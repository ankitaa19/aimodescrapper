import fs from 'node:fs';
import path from 'node:path';
import { ensureDirForFile, fileExists, isFileEmpty } from '../utils/files.js';

export class CSVWriter {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    this.mainCsvPath = config.outputCsvPath;
    this.failedCsvPath = config.failedCsvPath;
    this.missingCsvPath = config.missingCsvPath;
    this.ensureFiles();
  }

  ensureFiles() {
    for (const csvPath of [this.mainCsvPath, this.failedCsvPath, this.missingCsvPath]) {
      ensureDirForFile(csvPath);
      if (!fileExists(csvPath)) {
        const header = this.config.csvColumns.join(',') + '\n';
        fs.writeFileSync(csvPath, header, 'utf8');
      }
    }
  }

  saveCollege(collegeData) {
    const row = this.formatRow(collegeData);
    try {
      fs.appendFileSync(this.mainCsvPath, row + '\n', 'utf8');
      this.logger.debug('College saved to main CSV', { college: collegeData.college_name });
      return true;
    } catch (error) {
      this.logger.error('Failed to save to main CSV', {
        college: collegeData.college_name,
        error: error.message
      });
      return false;
    }
  }

  saveFailedCollege(collegeName, reason = '') {
    const data = {
      college_name: collegeName,
      confidence_score: 0,
      last_updated: new Date().toISOString(),
      source: this.config.source,
      _error_reason: reason
    };
    const row = this.formatRow(data);
    try {
      fs.appendFileSync(this.failedCsvPath, row + '\n', 'utf8');
      this.logger.debug('College saved to failed CSV', { college: collegeName, reason });
      return true;
    } catch (error) {
      this.logger.error('Failed to save to failed CSV', error);
      return false;
    }
  }

  saveMissingDataCollege(collegeData, missingFields = []) {
    const data = {
      ...collegeData,
      _missing_fields: missingFields.join('; ')
    };
    const row = this.formatRow(data);
    try {
      fs.appendFileSync(this.missingCsvPath, row + '\n', 'utf8');
      this.logger.debug('College saved to missing data CSV', {
        college: collegeData.college_name,
        missing: missingFields
      });
      return true;
    } catch (error) {
      this.logger.error('Failed to save to missing CSV', error);
      return false;
    }
  }

  formatRow(data) {
    const values = this.config.csvColumns.map(col => {
      const value = data[col] || '';
      // Escape quotes and wrap in quotes if contains comma
      const escaped = String(value).replace(/"/g, '""');
      if (escaped.includes(',') || escaped.includes('"') || escaped.includes('\n')) {
        return `"${escaped}"`;
      }
      return escaped;
    });
    return values.join(',');
  }

  getStats() {
    try {
      const mainCount = this.countLines(this.mainCsvPath) - 1; // Exclude header
      const failedCount = this.countLines(this.failedCsvPath) - 1;
      const missingCount = this.countLines(this.missingCsvPath) - 1;

      return {
        saved: mainCount,
        failed: failedCount,
        incomplete: missingCount
      };
    } catch (error) {
      this.logger.error('Error getting CSV stats', error);
      return { saved: 0, failed: 0, incomplete: 0 };
    }
  }

  countLines(filePath) {
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      return content.split('\n').filter(l => l.trim()).length;
    } catch {
      return 0;
    }
  }
}
