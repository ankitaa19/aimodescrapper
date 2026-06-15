import { Logger } from '../utils/logger.js';
import { loadConfig } from '../config.js';
import { ProgressTracker } from '../progress/progressTracker.js';
import { QueueManager } from '../queue/queueManager.js';
import { BrowserManager } from '../browser/browserManager.js';
import { PromptManager } from '../prompts/promptManager.js';
import { AIModeController } from '../ai/aiModeController.js';
import { ResponseExtractor } from '../extract/responseExtractor.js';
import { Validator } from '../validate/validator.js';
import { MongoDB } from '../storage/mongoDb.js';
import { CSVWriter } from '../storage/csvWriter.js';
import { runEnvironmentChecks } from '../utils/environment.js';

export class Scraper {
  constructor() {
    this.config = loadConfig();
    this.logger = new Logger(this.config.logPath);
    this.progressTracker = null;
    this.queueManager = null;
    this.browserManager = null;
    this.promptManager = new PromptManager(this.logger);
    this.aiController = null;
    this.responseExtractor = new ResponseExtractor(this.logger);
    this.validator = new Validator(this.logger);
    this.mongodb = new MongoDB(this.config, this.logger);
    this.csvWriter = new CSVWriter(this.config, this.logger);
  }

  async initialize() {
    this.logger.info('====== College AI Mode Scraper Starting ======');
    this.logger.info('Configuration loaded', {
      inputCsv: this.config.inputCsvPath,
      outputCsv: this.config.outputCsvPath,
      mongoDb: this.config.mongo.uri ? 'enabled' : 'disabled'
    });

    // Run environment checks
    await runEnvironmentChecks(this.config, this.logger);

    // Initialize components
    this.progressTracker = new ProgressTracker(this.config.checkpointPath, this.logger);
    this.queueManager = new QueueManager(this.config.inputCsvPath, this.progressTracker, this.logger);
    this.browserManager = new BrowserManager(this.config, this.logger);
    this.aiController = new AIModeController(this.browserManager, this.config, this.logger);

    // Load queue
    await this.queueManager.load();

    // Initialize browser
    await this.browserManager.initialize();

    // Connect to MongoDB
    await this.mongodb.connect();

    this.logger.info('All components initialized');
  }

  async run() {
    try {
      await this.initialize();

      const startTime = Date.now();
      this.logger.info('Starting scraping loop');

      while (this.queueManager.hasMore()) {
        const college = this.queueManager.next();
        if (!college) break;

        this.logger.info(`Processing college ${college.index}: ${college.name}`);

        try {
          const collegeData = await this.processCollege(college);
          
          if (collegeData) {
            // Save to CSV immediately
            this.csvWriter.saveCollege(collegeData);
            
            // Save to MongoDB
            await this.mongodb.saveCollege(collegeData);
            
            // Mark as completed
            this.progressTracker.markCompleted(college.name);
            
            this.logger.info(`Completed: ${college.name}`, {
              confidence: collegeData.confidence_score
            });
          }
        } catch (error) {
          this.logger.error(`Error processing college ${college.name}`, { error: error.message, stack: error.stack });
          this.logger.error(`Failed to process college: ${college.name}`);
          this.csvWriter.saveFailedCollege(college.name, error.message);
          this.progressTracker.markFailed(college.name, error.message);
        }

        // Check progress every 10 colleges
        if (college.index % 10 === 0) {
          this.logProgress();
        }

        // Auto-restart browser every 100 colleges
        await this.browserManager.maybeRestartSession();
      }

      const duration = (Date.now() - startTime) / 1000;
      this.logger.info('====== Scraping Complete ======');
      this.logFinalStats(duration);

    } catch (error) {
      this.logger.error('Fatal error in scraper', error);
      throw error;
    } finally {
      await this.cleanup();
    }
  }

  async processCollege(college) {
    const collegeData = { college_name: college.name };

    try {
      // Stage 1: Basic Info
      this.logger.info(`Stage 1: Getting basic info for ${college.name}`);
      const basicPrompt = this.promptManager.basicProfilePrompt(college.name);
      const basicResponse = await this.aiController.prompt(basicPrompt);
      const basicInfo = this.responseExtractor.extractBasicInfo(basicResponse);
      Object.assign(collegeData, basicInfo);

      // Stage 2: Principal
      this.logger.info(`Stage 2: Getting principal info for ${college.name}`);
      const principalPrompt = this.promptManager.principalPrompt(college.name);
      const principalResponse = await this.aiController.prompt(principalPrompt);
      const principalInfo = this.responseExtractor.extractPrincipalInfo(principalResponse);
      Object.assign(collegeData, principalInfo);

      // Stage 3: Placement
      this.logger.info(`Stage 3: Getting placement info for ${college.name}`);
      const placementPrompt = this.promptManager.placementPrompt(college.name);
      const placementResponse = await this.aiController.prompt(placementPrompt);
      const placementInfo = this.responseExtractor.extractPlacementInfo(placementResponse);
      Object.assign(collegeData, placementInfo);

      // Stage 4: Admission
      this.logger.info(`Stage 4: Getting admission info for ${college.name}`);
      const admissionPrompt = this.promptManager.admissionPrompt(college.name);
      const admissionResponse = await this.aiController.prompt(admissionPrompt);
      const admissionInfo = this.responseExtractor.extractAdmissionInfo(admissionResponse);
      Object.assign(collegeData, admissionInfo);

      // Validate and score
      const validation = this.validator.validateAndScore(collegeData);
      collegeData.confidence_score = validation.confidence;
      collegeData.last_updated = new Date().toISOString();
      collegeData.source = this.config.source;

      if (validation.warnings.length > 0) {
        this.logger.warn(`Warnings for ${college.name}`, { warnings: validation.warnings });
      }

      // Check if retry needed
      const retryField = this.validator.shouldRetry(collegeData, validation.scores);
      if (retryField && college.retryAttempt < 2) {
        college.retryAttempt = (college.retryAttempt || 0) + 1;
        this.logger.info(`Retrying ${retryField} info for ${college.name}`, {
          attempt: college.retryAttempt
        });

        const retryPrompt = this.promptManager.retryPrompt(
          college.name,
          retryField,
          'Initial attempt incomplete'
        );
        const retryResponse = await this.aiController.prompt(retryPrompt);

        if (retryField === 'placement') {
          const retryInfo = this.responseExtractor.extractPlacementInfo(retryResponse);
          Object.assign(collegeData, retryInfo);
        } else if (retryField === 'principal') {
          const retryInfo = this.responseExtractor.extractPrincipalInfo(retryResponse);
          Object.assign(collegeData, retryInfo);
        }

        // Re-validate
        const revalidation = this.validator.validateAndScore(collegeData);
        collegeData.confidence_score = revalidation.confidence;
      }

      if (validation.warnings.length > 0 && validation.confidence < 50) {
        this.progressTracker.markIncomplete(college.name, validation.warnings);
        this.csvWriter.saveMissingDataCollege(collegeData, validation.warnings);
      }

      return collegeData;

    } catch (error) {
      this.logger.error(`Error processing college ${college.name}`, error);
      throw error;
    }
  }

  logProgress() {
    const progress = this.queueManager.getProgress();
    const csvStats = this.csvWriter.getStats();
    
    this.logger.info('Progress checkpoint', {
      percentComplete: progress.percentComplete,
      completed: progress.completed,
      failed: progress.failed,
      remaining: progress.remaining,
      csvSaved: csvStats.saved,
      csvFailed: csvStats.failed
    });
  }

  async logFinalStats(duration) {
    const progress = this.queueManager.getProgress();
    const csvStats = this.csvWriter.getStats();
    const mongoStats = await this.mongodb.getStats();

    this.logger.info('Final Statistics', {
      totalColleges: progress.totalColleges,
      completed: progress.completed,
      failed: progress.failed,
      incomplete: progress.incomplete,
      csvSaved: csvStats.saved,
      mongoSaved: mongoStats?.totalDocuments || 0,
      avgConfidence: mongoStats?.averageConfidence?.toFixed(1) || 'N/A',
      durationSeconds: Math.round(duration)
    });
  }

  async cleanup() {
    this.logger.info('Cleaning up...');
    
    try {
      if (this.browserManager) {
        await this.browserManager.close();
      }
      if (this.mongodb) {
        await this.mongodb.close();
      }
    } catch (error) {
      this.logger.error('Error during cleanup', error);
    }

    this.logger.info('Scraper session ended');
  }
}
