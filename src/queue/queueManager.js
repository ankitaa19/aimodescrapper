import fs from 'node:fs';
import csv from 'csv-parser';

export class QueueManager {
  constructor(csvPath, progressTracker, logger) {
    this.csvPath = csvPath;
    this.progressTracker = progressTracker;
    this.logger = logger;
    this.colleges = [];
    this.queue = [];
    this.currentIndex = 0;
  }

  async load() {
    return new Promise((resolve, reject) => {
      this.colleges = [];
      fs.createReadStream(this.csvPath)
        .pipe(csv())
        .on('data', (row) => {
          const collegeName = row.college_name || row.College || row.college || Object.values(row)[0];
          if (collegeName && collegeName.trim()) {
            this.colleges.push({
              name: collegeName.trim(),
              index: this.colleges.length + 1
            });
          }
        })
        .on('end', () => {
          this.buildQueue();
          this.logger.info('Queue loaded', { total: this.colleges.length });
          resolve();
        })
        .on('error', reject);
    });
  }

  buildQueue() {
    this.queue = this.colleges.filter(c => !this.progressTracker.isCompleted(c.name));
    this.currentIndex = 0;
    this.logger.info('Queue built', { 
      total: this.colleges.length,
      remaining: this.queue.length,
      alreadyProcessed: this.colleges.length - this.queue.length
    });
  }

  next() {
    if (this.currentIndex < this.queue.length) {
      const college = this.queue[this.currentIndex];
      this.currentIndex++;
      return college;
    }
    return null;
  }

  hasMore() {
    return this.currentIndex < this.queue.length;
  }

  getProgress() {
    const total = this.colleges.length;
    const processed = this.progressTracker.getStats();
    return {
      totalColleges: total,
      remaining: this.queue.length - (this.currentIndex - 1),
      completed: processed.completed,
      failed: processed.failed,
      incomplete: processed.incomplete,
      percentComplete: total > 0 ? Math.round((processed.completed / total) * 100) : 0
    };
  }
}
