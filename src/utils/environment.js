import fs from 'node:fs';

export async function runEnvironmentChecks(config, logger) {
  if (!fs.existsSync(config.inputCsvPath)) {
    throw new Error(`Input CSV missing: ${config.inputCsvPath}`);
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const response = await fetch('https://www.google.com/generate_204', {
      method: 'GET',
      signal: controller.signal
    });
    clearTimeout(timeout);

    if (!response.ok && response.status !== 204) {
      throw new Error(`Unexpected status ${response.status}`);
    }
  } catch (error) {
    logger.error('Internet check failed; Google AI Mode scraping cannot start.', {
      error: error.message
    });
    throw error;
  }
}
