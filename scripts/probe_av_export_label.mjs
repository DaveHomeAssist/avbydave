#!/usr/bin/env node
// Console export names the open department, help text names the file that pack
// saves, and clicking it downloads that file. Covers every native pack.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import { closeTopics, suiteTopic } from './av-menu-journey.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.woff2': 'font/woff2', '.webp': 'image/webp', '.jpg': 'image/jpeg',
};
const PACKS = [
  { id: 'show-control', label: 'Show Control', file: 'show-control-backup.json', noun: 'run' },
  { id: 'audio', label: 'Audio', file: 'av-audio.json', noun: 'plan' },
  { id: 'video', label: 'Video', file: 'av-video.json', noun: 'plan' },
  { id: 'lighting', label: 'Lighting', file: 'av-lighting-plan.json', noun: 'plan' },
  { id: 'infrastructure', label: 'Power, Network & Cable', file: 'infrastructure-plan.json', noun: 'plan' },
  { id: 'show-ops', label: 'Show Ops', file: 'show-ops-backup.json', noun: 'show' },
  { id: 'front-office', label: 'Front Office', file: 'front-office.json', noun: 'document' },
  { id: 'shop', label: 'The Shop', file: 'the-shop-plan.json', noun: 'plan' },
  { id: 'calculator', label: 'AV Calculator', file: 'av-calculator-summary.txt', noun: 'summary' },
  { id: 'equipment-lab', label: 'Equipment Lab', file: 'equipment-lab-catalog.json', noun: 'catalog' },
];

const server = createServer(async (request, response) => {
  let file = resolve(ROOT, '.' + decodeURIComponent(new URL(request.url, 'http://probe').pathname));
  if (file !== ROOT && !file.startsWith(ROOT + sep)) return response.writeHead(403).end();
  try {
    if ((await stat(file)).isDirectory()) file = resolve(file, 'index.html');
    response.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(await readFile(file));
  } catch {
    response.writeHead(404).end('not found');
  }
});
await new Promise(ready => server.listen(0, '127.0.0.1', ready));
const base = `http://127.0.0.1:${server.address().port}`;
const channel = process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {};
const browser = await chromium.launch({ headless: true, ...channel, args: process.argv.includes('--no-sandbox') ? ['--no-sandbox'] : [] });

async function assertExportControl(button, pack) {
  const name = `Export ${pack.label}`;
  const help = `Export the ${pack.label} ${pack.noun} as ${pack.file}`;
  await button.waitFor({ state: 'visible' });
  assert.equal(await button.textContent(), name);
  assert.equal(await button.getAttribute('aria-label'), name);
  assert.equal(await button.getAttribute('title'), help);
  assert.equal(await button.isDisabled(), false);
}

try {
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await desktop.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  await page.goto(`${base}/av/?app=workspace`);
  await page.locator('.suite-app').waitFor();
  const idle = page.locator('.suite-utilities').getByRole('button', { name: 'Export', exact: true });
  await idle.waitFor();
  assert.equal(await idle.isDisabled(), true, 'export stays disabled until a department is open');
  assert.equal(await idle.getAttribute('title'), 'Open a department to export its file');
  assert.equal(await page.getByRole('button', { name: 'Export show', exact: true }).count(), 0);

  for (const pack of PACKS) {
    await page.goto(`${base}/av/?app=${pack.id}`);
    await page.locator(`.suite-app[data-active-app="${pack.id}"]`).waitFor();
    await page.locator('.suite-header h1').filter({ hasText: pack.label }).waitFor();
    if (pack.id === 'calculator') await page.locator('.console-panel #delayDistance').waitFor();
    if (pack.id === 'equipment-lab') await page.locator('.lab-list, .lab-library, [data-pack-dialogs="equipment-lab"]').first().waitFor();
    const headerButton = page.locator('.suite-utilities').getByRole('button', { name: `Export ${pack.label}`, exact: true });
    await assertExportControl(headerButton, pack);
    const download = page.waitForEvent('download');
    await headerButton.click();
    const file = await download;
    assert.equal(file.suggestedFilename(), pack.file, `${pack.id} saves ${pack.file}`);
    await suiteTopic(page, 'Project');
    await assertExportControl(page.locator('dialog.topic-menu[open]').getByRole('button', { name: `Export ${pack.label}`, exact: true }), pack);
    await closeTopics(page);
  }
  assert.deepEqual(errors, []);
  await desktop.close();

  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const phonePage = await phone.newPage();
  phonePage.setDefaultTimeout(20000);
  await phonePage.goto(`${base}/av/?app=show-ops`);
  await phonePage.locator('.suite-app[data-active-app="show-ops"]').waitFor();
  assert.equal(await phonePage.locator('.suite-utilities').isVisible(), false, 'phone header hides the inline export');
  await suiteTopic(phonePage, 'Project');
  const menuExport = phonePage.locator('dialog.topic-menu[open]').getByRole('button', { name: 'Export Show Ops', exact: true });
  await assertExportControl(menuExport, PACKS.find(pack => pack.id === 'show-ops'));
  const phoneDownload = phonePage.waitForEvent('download');
  await menuExport.click();
  assert.equal((await phoneDownload).suggestedFilename(), 'show-ops-backup.json');
  await phone.close();

  console.log(`PASS export labels: ${PACKS.length} packs name the open department and save the matching file`);
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
