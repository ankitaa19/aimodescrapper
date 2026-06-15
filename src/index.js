import { Scraper } from './scraper/scraper.js';

async function main() {
  const args = process.argv.slice(2);
  const showPreviewPrompts = args.includes('--preview-prompts');

  if (showPreviewPrompts) {
    await previewPrompts();
    return;
  }

  const scraper = new Scraper();
  
  try {
    await scraper.run();
    process.exit(0);
  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  }
}

async function previewPrompts() {
  const { PromptManager } = await import('./prompts/promptManager.js');
  const { Logger } = await import('./utils/logger.js');
  
  const logger = new Logger('./logs/preview.log');
  const promptManager = new PromptManager(logger);
  
  const collegeName = 'IIT Bombay';
  const prompts = promptManager.generatePrompts(collegeName);
  
  console.log('\n========== PROMPT PREVIEW ==========\n');
  console.log('STAGE 1: Basic College Information');
  console.log('-'.repeat(50));
  console.log(prompts.basic);
  console.log('\n');
  
  console.log('STAGE 2: Principal Details');
  console.log('-'.repeat(50));
  console.log(prompts.principal);
  console.log('\n');
  
  console.log('STAGE 3: Placement Cell');
  console.log('-'.repeat(50));
  console.log(prompts.placement);
  console.log('\n');
  
  console.log('STAGE 4: Admission Helpline');
  console.log('-'.repeat(50));
  console.log(prompts.admission);
  console.log('\n');
}

main();
