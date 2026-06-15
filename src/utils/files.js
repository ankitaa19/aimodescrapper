import fs from 'node:fs';
import path from 'node:path';

export function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

export function ensureDirForFile(filePath) {
  ensureDir(path.dirname(filePath));
}

export function fileExists(filePath) {
  return fs.existsSync(filePath);
}

export function isFileEmpty(filePath) {
  if (!fileExists(filePath)) return true;
  return fs.statSync(filePath).size === 0;
}

export function readJsonFile(filePath, fallback) {
  if (!fileExists(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

export function writeJsonFile(filePath, data) {
  ensureDirForFile(filePath);
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}
