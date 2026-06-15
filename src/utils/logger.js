import fs from 'node:fs';
import { ensureDirForFile } from './files.js';

export class Logger {
  constructor(logPath) {
    this.logPath = logPath;
    ensureDirForFile(logPath);
  }

  info(message, meta = {}) {
    this.write('INFO', message, meta);
  }

  debug(message, meta = {}) {
    this.write('DEBUG', message, meta);
  }

  warn(message, meta = {}) {
    this.write('WARN', message, meta);
  }

  error(message, meta = {}) {
    this.write('ERROR', message, meta);
  }

  write(level, message, meta = {}) {
    const timestamp = new Date().toISOString();
    const metaText = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
    const line = `[${timestamp}] ${level} ${message}${metaText}`;
    console.log(line);
    fs.appendFileSync(this.logPath, `${line}\n`, 'utf8');
  }
}
