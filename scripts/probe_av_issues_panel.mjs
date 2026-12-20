// The All issues panel lists every open problem from saved plans and writes nothing (reconciliation D).
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serveFamilies } from './av-family-probe.mjs';

const seed = {
  'sbd.frontOffice.document.v1': JSON.stringify({ version: 1, clients: [{ id: 'c1', name: 'Acme', contact: '', notes: '' }], venues: [{ id: 'v1', name: 'Grand Hall', location: '', notes: '' }], jobs: [{ id: 'j1', name: 'Spring Gala', clientId: 'c1', venueId: 'v1', stage: 'Advance', nextAction: '', updates: [] }] }),
  'sbd.avLighting.v1': JSON.stringify({ schema: 'system-by-dave.av-lighting.v1', jobId: 'j1', meta: { showName: 'Spring Gala', venue: '', lead: '' }, items: [{ id: 'f1', unit: '12', fixture: 'Spot', position: '', mode: '', universe: '', address: '', channel: '', dimmer: '', color: '', focus: '', status: 'issue', notes: 'Lamp out' }] }),
  'sbd.shop.v1': JSON.stringify({ schema: 'system-by-dave.shop.v1', name: 'Shop', items: [] }),
  'sbd.avVideo.v1': '{broken',
};
const site = await serveFamilies();
const channel = process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {};
const browser = await chromium.launch({ headless: true, ...channel, args: ['--no-sandbox'] });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(seed => { if (!sessionStorage.getItem('seeded')) { for (const [key, value] of Object.entries(seed)) localStorage.setItem(key, value); sessionStorage.setItem('seeded', '1'); } }, seed);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const snapshot = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(key => !key.startsWith('sbd.avSuite.') && !/layout|draft/.test(key)).sort().map(key => [key, localStorage.getItem(key)])));
  await page.goto(`${site.base}/av/?app=workspace`);
  await page.locator('.suite-app').waitFor();
  const before = await snapshot();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('sbd:rail-open-panel', { cancelable: true, detail: { type: 'suite:issues' } })));
  const panel = page.locator('.suite-issues');
  await panel.waitFor();
  const rows = panel.locator('.suite-issue');
  assert.equal(await rows.count(), 1);
  assert.match(await rows.first().textContent(), /Unit 12 Spot/);
  assert.match(await rows.first().textContent(), /Lighting · Blocking · issue · Spring Gala · Grand Hall/);
  assert.match(await rows.first().textContent(), /Lamp out/);
  assert.match(await panel.textContent(), /The saved Video plan is unreadable, so its issues are not listed\./);
  assert.match(await panel.locator('.suite-issues__count').textContent(), /1 issue · 1 blocking · 0 watch/);

  await panel.getByLabel('Severity', { exact: true }).selectOption('watch');
  assert.equal(await rows.count(), 0);
  assert.match(await panel.locator('.suite-issues__count').textContent(), /No issues match these filters/);
  await panel.getByLabel('Severity', { exact: true }).selectOption('');
  await panel.getByLabel('Job', { exact: true }).selectOption({ label: 'Not linked to a job' });
  assert.equal(await rows.count(), 0);
  await panel.getByLabel('Job', { exact: true }).selectOption('j1');
  assert.equal(await rows.count(), 1);

  // A row opens the panel that holds its source record: beside the list when there is room,
  // otherwise in that application's own view.
  await rows.first().click();
  await page.locator('[data-panel="fixtures"]').waitFor();
  assert.match(await page.locator('footer.message').textContent(), /Find "Unit 12 Spot"/);
  for (const [width, height] of [[1440, 900], [375, 812]]) {
    await page.setViewportSize({ width, height });
    const metrics = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, h: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight }));
    assert.ok(metrics.w <= metrics.cw && metrics.h <= metrics.ch, `page does not scroll at ${width}: ${JSON.stringify(metrics)}`);
  }
  assert.deepEqual(await snapshot(), before, 'the panel writes to no plan');
  assert.deepEqual(errors, []);
  console.log('PASS All issues panel: lists saved-plan issues with job, names an unreadable plan, filters, opens the source panel, writes nothing');
} finally { await browser.close(); await site.close(); }
