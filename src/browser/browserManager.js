import { chromium } from 'playwright';
import { ensureDir } from '../utils/files.js';

export class BrowserManager {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    this.browser = null;
    this.context = null;
    this.page = null;
    this.sessionUsage = 0;
    this.sessionLimit = 100; // Auto-restart browser every 100 colleges
  }

  async initialize() {
    this.logger.info('Initializing browser...');
    ensureDir(this.config.browser.profileDir);

    const launchOptions = {
      channel: this.config.browser.channel,
      headless: this.config.browser.headless,
      args: [
        '--disable-blink-features=AutomationControlled',
        '--disable-web-resources',
        '--disable-popup-blocking'
      ]
    };

    this.browser = await chromium.launchPersistentContext(
      this.config.browser.profileDir,
      launchOptions
    );

    this.context = this.browser;
    this.page = await this.context.newPage();

    this.logger.info('Browser initialized');
    
    if (this.config.browser.loginPauseOnStart) {
      this.logger.info('Pausing for Google login - please log in to Google AI Mode in the browser');
      this.logger.info('Press ENTER in terminal when login is complete...');
      await this.waitForUserInput();
    }

    await this.page.goto(this.config.browser.aiModeUrl, { waitUntil: 'domcontentloaded' });
    this.logger.info('Navigated to Google AI Mode');
    
    // Wait for Google Search AI Mode to load its custom elements.
    await this.page.waitForTimeout(3000);
    this.logger.info('Google AI Mode ready');
  }

  async waitForUserInput() {
    return new Promise(resolve => {
      const { stdin } = process;
      stdin.setRawMode(true);
      stdin.resume();
      stdin.on('data', () => {
        stdin.setRawMode(false);
        stdin.pause();
        resolve();
      });
    });
  }

  async ensurePageReady() {
    try {
      if (!this.page || this.page.isClosed()) {
        this.logger.warn('Page closed, creating new page');
        this.page = await this.context.newPage();
      }
      await this.page.goto(this.config.browser.aiModeUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    } catch (error) {
      this.logger.error('Failed to ensure page ready', { error: error.message });
      throw error;
    }
  }

  async maybeRestartSession() {
    this.sessionUsage++;
    if (this.sessionUsage >= this.sessionLimit) {
      this.logger.info('Session restart threshold reached, restarting browser', { sessionUsage: this.sessionUsage });
      await this.restartBrowser();
      this.sessionUsage = 0;
    }
  }

  async restartBrowser() {
    try {
      this.logger.info('Restarting browser session...');
      if (this.page && !this.page.isClosed()) {
        await this.page.close();
      }
      if (this.context && this.context.close) {
        await this.context.close();
      }
      await this.initialize();
      this.logger.info('Browser restarted successfully');
    } catch (error) {
      this.logger.error('Browser restart failed', error);
      throw error;
    }
  }

  getPage() {
    return this.page;
  }

  async close() {
    try {
      if (this.page && !this.page.isClosed()) {
        await this.page.close();
      }
      if (this.context && this.context.close) {
        await this.context.close();
      }
      this.logger.info('Browser closed');
    } catch (error) {
      this.logger.error('Error closing browser', error);
    }
  }
}
