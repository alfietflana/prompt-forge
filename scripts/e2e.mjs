import { chromium } from 'playwright-core';

const EXEC = process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const BASE = process.env.BASE_URL || 'http://localhost:4173';

let failures = 0;
const ok = (c, label) => {
  console.log(`  ${c ? 'ok  ' : 'FAIL'} ${label}`);
  if (!c) failures += 1;
};

const run = async () => {
  const browser = await chromium.launch({ executablePath: EXEC });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => {
    console.log('  PAGE ERROR:', e.message);
    failures += 1;
  });

  await page.goto(BASE, { waitUntil: 'networkidle' });

  // 1. New / empty state
  console.log('\nInitial state:');
  ok(await page.getByText('Your prompt appears here').isVisible(), 'empty preview state shows');

  // 2. Select a mode (Coding)
  console.log('\nMode switching:');
  await page.getByRole('tab', { name: 'Coding' }).click();
  ok(await page.getByText('A precise engineering task').isVisible(), 'coding mode tagline shows');
  ok(await page.getByText('Tech Stack').first().isVisible(), 'coding-specific field appears');

  // Switch to General for the main flow
  await page.getByRole('tab', { name: 'General' }).click();

  // 3-4. Add basic info and watch preview update
  console.log('\nLive preview:');
  await page.locator('#f-role').fill('a senior product marketer');
  await page.locator('#f-task').fill('write a launch announcement for (PRODUCT)');
  const previewText = page.locator('.prompt-text');
  await previewText.waitFor();
  ok((await previewText.innerText()).includes('You are a senior product marketer'), 'role appears in preview');
  ok((await previewText.innerText()).includes('Your task is to write a launch announcement'), 'task appears as directive');

  // 5. Variables — (PRODUCT) highlighted + legend
  console.log('\nVariables:');
  ok((await page.locator('.prompt-text .tok').allInnerTexts()).includes('(PRODUCT)'), 'variable highlighted in preview');
  ok(await page.locator('.var-legend').isVisible(), 'variable legend shows');

  // Register a variable via the panel
  await page.locator('.prefix-control input').fill('target_audience');
  await page.getByRole('button', { name: 'Add' }).click();
  ok((await page.locator('.var-token').allInnerTexts()).some((t) => t.includes('TARGET_AUDIENCE')), 'variable registered in panel');

  // 6. Quality responds
  console.log('\nQuality scoring:');
  const scoreChip = page.locator('.score-chip .score-num');
  const lowScore = parseInt(await scoreChip.innerText(), 10);
  await page.locator('#f-context').fill(
    'The product is a budgeting app that categorises spending automatically and warns users before they overspend. It launches next month and we want to drive free-trial signups from the announcement.',
  );
  await page.locator('#f-requirements').fill('Lead with the core benefit\nKeep it under 200 words\nEnd with a clear call to action');
  await page.locator('#f-outputFormat').fill('a headline, two short paragraphs and a call-to-action line');
  await page.waitForTimeout(150);
  const highScore = parseInt(await scoreChip.innerText(), 10);
  console.log(`    low=${lowScore} high=${highScore}`);
  ok(highScore > lowScore + 15, 'score rises substantially as detail is added');

  // Quality tab
  await page.getByRole('tab', { name: /Quality/ }).click();
  ok(await page.locator('.ring-num').isVisible(), 'quality ring visible');
  ok((await page.locator('.factor').count()) === 5, 'five quality factors shown');

  // 7. Save
  console.log('\nSave & library:');
  await page.locator('.title-input').fill('Launch announcement');
  await page.getByRole('button', { name: /^Save$/ }).click();
  ok((await page.locator('.toast').innerText()).includes('Saved'), 'save confirmation toast');

  // 8. Find in library
  await page.locator('button[aria-label="Open library"]').click();
  ok(await page.getByRole('heading', { name: 'Prompt Library' }).isVisible(), 'library opens');
  ok(await page.getByText('Launch announcement').first().isVisible(), 'saved prompt appears in library');

  // 11. Duplicate
  console.log('\nDuplicate & delete:');
  await page.locator('.prompt-card').first().locator('button[aria-label="Duplicate"]').click();
  await page.waitForTimeout(100);
  ok((await page.locator('.prompt-card').count()) === 2, 'duplicate creates a second card');

  // 12. Delete the duplicate (the copy)
  const copyCard = page.locator('.prompt-card', { hasText: '(copy)' });
  await copyCard.locator('button[aria-label="Delete"]').click();
  await page.locator('.modal-foot').getByRole('button', { name: 'Delete' }).click();
  await page.waitForTimeout(100);
  ok((await page.locator('.prompt-card').count()) === 1, 'duplicate deleted');

  // Favorite
  await page.locator('.prompt-card').first().locator('button[aria-label="Favourite"]').click();
  await page.getByRole('button', { name: 'Favourites', exact: true }).click();
  ok((await page.locator('.prompt-card').count()) === 1, 'favourite filter works');

  // 9-10. Reopen and copy
  console.log('\nReopen & copy:');
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await page.locator('.prompt-card-body').first().click();
  ok(await page.locator('#f-role').isVisible(), 'reopened into builder');
  ok((await page.locator('#f-role').inputValue()) === 'a senior product marketer', 'field values restored');

  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: /Copy/ }).click();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  ok(clip.includes('You are a senior product marketer') && clip.includes('(PRODUCT)'), 'clipboard has full prompt with variables');

  // 13. Persistence across reload
  console.log('\nPersistence:');
  await page.reload({ waitUntil: 'networkidle' });
  ok((await page.locator('#f-task').inputValue()).includes('launch announcement'), 'draft persists across reload');
  await page.locator('button[aria-label="Open library"]').click();
  ok(await page.getByText('Launch announcement').first().isVisible(), 'library persists across reload');

  // 14. Reset handling
  console.log('\nReset:');
  await page.locator('button[aria-label="Back to builder"]').click();
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Clear builder' }).click();
  await page.locator('.modal-foot').getByRole('button', { name: 'Clear' }).click();
  await page.waitForTimeout(100);
  ok((await page.locator('#f-role').inputValue()) === '', 'builder cleared after reset');
  ok(await page.getByText('Your prompt appears here').isVisible(), 'empty state returns after reset');

  await browser.close();
  console.log(`\n${failures === 0 ? 'E2E ALL PASSED' : failures + ' E2E FAILED'}\n`);
  process.exit(failures === 0 ? 0 : 1);
};

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
