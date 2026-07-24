import { chromium } from 'playwright-core';

const EXEC = process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:4173';
const DIR = process.env.SHOT_DIR || '.';

const browser = await chromium.launch({ executablePath: EXEC });
const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(BASE, { waitUntil: 'networkidle' });

// Fill a rich general prompt
await page.locator('#f-role').fill('a senior product marketer');
await page.locator('#f-task').fill('write a launch announcement for (PRODUCT) aimed at (TARGET_AUDIENCE)');
await page.locator('#f-context').fill('The product is a budgeting app that categorises spending automatically and warns users before they overspend. It launches next month; we want free-trial signups.');
await page.locator('#f-audience').fill('first-time budgeters in their twenties');
await page.locator('#f-requirements').fill('Lead with the core benefit\nKeep it under 200 words\nEnd with a clear call to action');
await page.locator('#f-constraints').fill('No hype or fake urgency\nAvoid finance jargon');
await page.locator('#f-outputFormat').fill('a headline, two short paragraphs and a call-to-action line');
await page.locator('#f-tone').fill('warm, confident and reassuring');
await page.locator('.title-input').fill('Product launch announcement');
await page.waitForTimeout(200);

await page.screenshot({ path: `${DIR}/shot-builder-light.png` });

// Quality tab
await page.getByRole('tab', { name: /Quality/ }).click();
await page.waitForTimeout(300);
await page.screenshot({ path: `${DIR}/shot-quality-light.png` });

// Dark theme
await page.getByRole('tab', { name: 'Prompt' }).click();
await page.getByRole('button', { name: 'More actions' }).click();
await page.getByRole('menuitem', { name: 'Dark theme' }).click();
await page.waitForTimeout(200);
await page.screenshot({ path: `${DIR}/shot-builder-dark.png` });

// Image mode (dark) — confirm the mode switch since there is content
const switchMode = async (name) => {
  await page.getByRole('tab', { name }).click();
  const confirmBtn = page.locator('.modal-foot').getByRole('button', { name: 'Switch mode' });
  if (await confirmBtn.isVisible().catch(() => false)) await confirmBtn.click();
  await page.waitForTimeout(150);
};
await switchMode('Image Generation');
await page.locator('#f-subject').fill('a lone lighthouse keeper in a wool sweater');
await page.locator('#f-composition').fill('low-angle wide shot, rule of thirds');
await page.locator('#f-style').fill('cinematic photography, muted film look');
await page.locator('#f-lighting').fill('stormy overcast light, single warm lamp glow');
await page.locator('#f-environment').fill('windswept Atlantic cliff at dusk');
await page.locator('#f-aspectRatio').fill('16:9');
await page.locator('#f-exclusions').fill('text, watermark, modern buildings');
await page.waitForTimeout(200);
await page.screenshot({ path: `${DIR}/shot-image-dark.png` });

// Save then library (dark)
await switchMode('General');
await page.getByRole('button', { name: /^Save$/ }).click();
await page.getByRole('button', { name: 'Improve' }).click();
await page.waitForTimeout(200);
await page.screenshot({ path: `${DIR}/shot-improve-dark.png` });
await page.getByRole('button', { name: 'Done' }).click();

await page.locator('button[aria-label="Open library"]').click();
await page.waitForTimeout(200);
await page.screenshot({ path: `${DIR}/shot-library-dark.png` });

// Mobile
const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const mp = await m.newPage();
await mp.goto(BASE, { waitUntil: 'networkidle' });
await mp.locator('#f-role').fill('a senior product marketer');
await mp.locator('#f-task').fill('write a launch announcement for (PRODUCT)');
await mp.waitForTimeout(200);
await mp.screenshot({ path: `${DIR}/shot-mobile-builder.png` });
await mp.getByRole('tab', { name: 'Preview' }).click();
await mp.waitForTimeout(200);
await mp.screenshot({ path: `${DIR}/shot-mobile-preview.png` });

await browser.close();
console.log('screenshots written');
process.exit(0);
