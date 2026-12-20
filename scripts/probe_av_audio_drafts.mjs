// Audio keeps unsaved edits as a recoverable draft, the same way every other pack does.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serveFamilies } from './av-family-probe.mjs';
import { recallPanel, savePack } from './av-menu-journey.mjs';

const STORE = 'sbd.avAudio.v1', DRAFT = 'sbd.avAudio.draft.v1';
const site = await serveFamilies();
const channel = process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {};
const browser = await chromium.launch({ headless: true, ...channel, args: ['--no-sandbox'] });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', dialog => dialog.accept());
  const read = key => page.evaluate(k => localStorage.getItem(k), key);
  const title = () => page.getByLabel('Plan title', { exact: true });
  const open = async () => { await page.goto(`${site.base}/av/?app=audio`); await page.locator('.suite-app[data-active-app="audio"]').waitFor(); };

  await open();
  await recallPanel(page, 'Project');
  await title().fill('Saved audio plan');
  await savePack(page);
  await page.waitForFunction(key => localStorage.getItem(key)?.includes('Saved audio plan'), STORE);
  const saved = await read(STORE);
  await page.waitForFunction(key => localStorage.getItem(key) === null, DRAFT);

  await title().fill('Unsaved audio edit');
  await page.waitForFunction(key => localStorage.getItem(key)?.includes('Unsaved audio edit'), DRAFT);
  assert.equal(await read(STORE), saved, 'a draft never changes the saved plan');

  await page.reload();
  await page.locator('.suite-app[data-active-app="audio"]').waitFor();
  await page.getByRole('button', { name: 'Restore draft', exact: true }).click();
  await recallPanel(page, 'Project');
  assert.equal(await title().inputValue(), 'Unsaved audio edit');
  assert.equal(await read(STORE), saved, 'restoring a draft does not save it');

  await page.reload();
  await page.locator('.suite-app[data-active-app="audio"]').waitFor();
  await page.getByRole('button', { name: 'Discard draft', exact: true }).click();
  await page.waitForFunction(key => localStorage.getItem(key) === null, DRAFT);
  await recallPanel(page, 'Project');
  assert.equal(await title().inputValue(), 'Saved audio plan');
  assert.equal(await read(STORE), saved);
  assert.deepEqual(errors, []);
  console.log('PASS Audio drafts: offer after reload, restore, discard, saved plan untouched');
} finally { await browser.close(); await site.close(); }
