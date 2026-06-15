export class AIModeController {
  constructor(browserManager, config, logger) {
    this.browserManager = browserManager;
    this.config = config;
    this.logger = logger;
  }

  async prompt(promptText) {
    const page = this.browserManager.getPage();

    try {
      await this.ensureAIModeReady();

      // Wait for AI input field to be ready
      await page.waitForTimeout(this.config.ai.requestDelayMs);

      // Debug: Log page title and URL
      const title = await page.title();
      const url = page.url();
      this.logger.info(`Page URL: ${url}, Title: ${title}`);

      const mainInput = await this.findInput();
      if (!mainInput) {
        // Try to get page HTML to debug
        const html = await page.content();
        this.logger.info(`Page HTML length: ${html.length}, Contains 'Google': ${html.includes('Google')}`);
        throw new Error('No input field found in Google AI Mode');
      }

      // Snapshot only the response area text (not full page) to avoid cross-college contamination.
      const responseBefore = await this.extractCurrentResponse(page);
      await mainInput.focus();

      await this.clearAndType(mainInput, promptText);

      // Wait for send button and click
      await page.waitForTimeout(500);
      const sentByButton = await this.clickSendButton();

      if (!sentByButton) {
        // Google AI Mode accepts Enter from the composer when no enabled send button is present.
        await mainInput.press('Enter');
      }

      this.logger.debug('Prompt sent to AI Mode');

      // Now wait for response
      return await this.waitForResponse(responseBefore);

    } catch (error) {
      this.logger.error('Error sending prompt to AI', { error: error.message });
      throw error;
    }
  }

  async ensureAIModeReady() {
    const page = this.browserManager.getPage();
    const aiModeUrl = this.config.browser.aiModeUrl;

    if (!page.url().startsWith(aiModeUrl.split('?')[0])) {
      await this.browserManager.ensurePageReady();
    }

    await page.waitForLoadState('domcontentloaded', { timeout: 30000 }).catch(() => { });

    const composeSelectors = [
      this.config.ai.composeSelector,
      'cr-button#composeButton',
      '#composeButton',
      '[title="Ask AI Mode in Google Search"]',
      '[aria-label*="AI Mode" i]',
      '[role="button"]:has-text("AI Mode")'
    ].filter(Boolean);

    for (const selector of composeSelectors) {
      const clicked = await this.clickVisible(selector, { timeout: 5000 });
      if (clicked) {
        this.logger.debug('Clicked AI Mode compose button', { selector });
        await page.waitForTimeout(2000);
        break;
      }
    }
  }

  async findInput() {
    const selectors = [
      this.config.ai.inputSelector,
      'textarea[aria-label*="Ask" i]',
      'textarea[aria-label*="Search" i]',
      'textarea[name="q"]',
      'textarea',
      'input[name="q"]',
      'input[type="text"]',
      '[contenteditable="true"]'
    ].filter(Boolean);

    for (const selector of selectors) {
      const element = await this.findVisibleElement(selector);
      if (element) {
        this.logger.info('Found AI Mode input', { selector });
        return element;
      }
    }

    return null;
  }

  async clearAndType(element, promptText) {
    const tagName = await element.evaluate(el => el.tagName.toLowerCase());
    const isTextInput = ['textarea', 'input'].includes(tagName);

    if (isTextInput) {
      await element.fill('');
      await element.type(promptText, { delay: 10 });
      return;
    }

    await element.evaluate(el => {
      el.textContent = '';
      el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' }));
    });
    await element.type(promptText, { delay: 10 });
  }

  async clickSendButton() {
    const selectors = [
      this.config.ai.sendSelector,
      'button[aria-label*="Send" i]',
      'button[aria-label*="Submit" i]',
      'button[aria-label*="Search" i]',
      '[role="button"][aria-label*="Send" i]',
      '[role="button"][aria-label*="Submit" i]',
      '[role="button"][aria-label*="Search" i]'
    ].filter(Boolean);

    for (const selector of selectors) {
      const clicked = await this.clickVisible(selector, { timeout: 3000 });
      if (clicked) {
        this.logger.debug('Clicked send button', { selector });
        return true;
      }
    }

    return false;
  }

  async findVisibleElement(selector) {
    const page = this.browserManager.getPage();
    const elements = await page.$$(selector).catch(() => []);
    this.logger.debug('Checking elements', { selector, count: elements.length });

    for (const element of elements) {
      const isVisible = await element.evaluate(el => {
        const rect = el.getBoundingClientRect();
        const style = window.getComputedStyle(el);
        return rect.width > 0 &&
          rect.height > 0 &&
          style.visibility !== 'hidden' &&
          style.display !== 'none' &&
          !el.disabled &&
          el.getAttribute('aria-disabled') !== 'true';
      }).catch(() => false);

      if (isVisible) return element;
    }

    return null;
  }

  async clickVisible(selector, options = {}) {
    const page = this.browserManager.getPage();
    const timeout = options.timeout ?? 5000;
    const locator = page.locator(selector).filter({ hasNot: page.locator('[aria-disabled="true"]') }).first();

    try {
      await locator.waitFor({ state: 'visible', timeout });
      await locator.click({ timeout });
      return true;
    } catch {
      const element = await this.findVisibleElement(selector);
      if (!element) return false;

      try {
        await element.click({ timeout });
        return true;
      } catch {
        return false;
      }
    }
  }

  async waitForResponse(textBeforeSubmit = '') {
    const page = this.browserManager.getPage();
    const responseSelector = this.config.ai.responseSelector ||
      '[role="article"], [data-testid="response"], .response-text, [class*="response"], main, [role="main"], #main';
    const timeoutMs = this.config.ai.timeoutMs;
    const pollMs = this.config.ai.pollMs;
    const stableMs = this.config.ai.stableMs;

    let lastText = '';
    let stableCount = 0;
    let elapsedMs = 0;

    try {
      while (elapsedMs < timeoutMs) {
        await page.waitForTimeout(pollMs);
        elapsedMs += pollMs;

        const totalText = await this.extractCurrentResponse(page, responseSelector, textBeforeSubmit);
        if (!totalText || totalText.length < 50) {
          continue;
        }

        // Check if response is stable (not changing)
        if (totalText === lastText) {
          stableCount++;
          if (stableCount * pollMs >= stableMs) {
            this.logger.debug('Response stable, extracting', { length: totalText.length });
            return totalText;
          }
        } else {
          stableCount = 0;
          lastText = totalText;
        }
      }

      // Return what we have if timeout reached
      if (lastText.length > 0) {
        this.logger.warn('Response timeout reached but returning partial response', { length: lastText.length });
        return lastText;
      }

      throw new Error('No response from AI Mode within timeout');
    } catch (error) {
      this.logger.error('Error waiting for response', { error: error.message });
      throw error;
    }
  }

  async extractCurrentResponse(page, selector = null, previousText = '') {
    const responseSelector = selector ||
      this.config.ai.responseSelector ||
      '[role="article"], [data-testid="response"], .response-text, [class*="response"], main, [role="main"], #main';
    const responses = await page.$$(responseSelector);

    let bestText = '';
    for (const element of responses) {
      const elementText = await element.evaluate(el => el.innerText || el.textContent || '').catch(() => '');
      if (elementText.length > bestText.length) {
        bestText = elementText;
      }
    }

    if (!bestText) {
      bestText = await this.getReadablePageText();
    }

    return this.stripPreviousText(bestText, previousText).trim();
  }

  async getReadablePageText() {
    const page = this.browserManager.getPage();
    return page.evaluate(() => document.body?.innerText || '').catch(() => '');
  }

  stripPreviousText(currentText, previousText) {
    if (!previousText || !currentText.startsWith(previousText)) {
      return currentText;
    }

    return currentText.slice(previousText.length);
  }

  async refreshIfNeeded() {
    try {
      const page = this.browserManager.getPage();
      // Check if page is still responsive
      await page.evaluate(() => true);
      return true;
    } catch {
      this.logger.warn('Page not responsive, restarting');
      await this.browserManager.restartBrowser();
      return false;
    }
  }
}
