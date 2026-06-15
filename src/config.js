import 'dotenv/config';
import path from 'node:path';

export const CSV_COLUMNS = [
  'college_name',
  'website',
  'state',
  'district',
  'city',
  'courses_provided',
  'principal_name',
  'principal_email',
  'principal_phone',
  'placement_coordinator_name',
  'placement_email',
  'placement_phone',
  'admission_helpline_name',
  'admission_email',
  'admission_phone',
  'confidence_score',
  'last_updated',
  'source'
];

const rootDir = process.cwd();

function envString(name, fallback = '') {
  const value = process.env[name];
  return value == null || value === '' ? fallback : value;
}

function envInt(name, fallback) {
  const raw = envString(name);
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function envBool(name, fallback) {
  const raw = envString(name);
  if (!raw) return fallback;
  return ['1', 'true', 'yes', 'y'].includes(raw.toLowerCase());
}

function resolveFromRoot(value) {
  return path.isAbsolute(value) ? value : path.resolve(rootDir, value);
}

export function loadConfig() {
  return {
    rootDir,
    inputCsvPath: resolveFromRoot(envString('INPUT_CSV_PATH', './college name - Sheet1.csv')),
    outputCsvPath: resolveFromRoot(envString('OUTPUT_CSV_PATH', './output/final_colleges.csv')),
    failedCsvPath: resolveFromRoot(envString('FAILED_CSV_PATH', './output/failed_colleges.csv')),
    missingCsvPath: resolveFromRoot(envString('MISSING_CSV_PATH', './output/missing_data_colleges.csv')),
    checkpointPath: resolveFromRoot(envString('CHECKPOINT_PATH', './progress/checkpoint.json')),
    logPath: resolveFromRoot(envString('LOG_PATH', './logs/scraper.log')),
    mongo: {
      uri: envString('MONGODB_URI'),
      dbName: envString('MONGODB_DB', 'college_ai_scraper'),
      collectionName: envString('MONGODB_COLLECTION', 'colleges')
    },
    browser: {
      aiModeUrl: envString('GOOGLE_AI_MODE_URL', 'https://www.google.com/search?udm=50'),
      profileDir: resolveFromRoot(envString('BROWSER_PROFILE_DIR', './browser-profile/google-ai-mode')),
      channel: envString('BROWSER_CHANNEL', 'chrome'),
      headless: envBool('HEADLESS', false),
      loginPauseOnStart: envBool('LOGIN_PAUSE_ON_START', false)
    },
    ai: {
      retryCount: envInt('RETRY_COUNT', 3),
      requestDelayMs: envInt('REQUEST_DELAY_MS', 2500),
      pollMs: envInt('RESPONSE_POLL_MS', 2000),
      stableMs: envInt('RESPONSE_STABLE_MS', 6000),
      timeoutMs: envInt('RESPONSE_TIMEOUT_MS', 90000),
      composeSelector: envString('AI_COMPOSE_SELECTOR'),
      inputSelector: envString('AI_INPUT_SELECTOR'),
      sendSelector: envString('AI_SEND_SELECTOR'),
      responseSelector: envString('AI_RESPONSE_SELECTOR')
    },
    source: envString('SOURCE', 'google_ai_mode'),
    csvColumns: CSV_COLUMNS
  };
}
