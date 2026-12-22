// The All issues panel lists every open problem from saved plans, selects the source row,
// shows Rail counts, and keeps a standalone log for problems with no source row.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serveFamilies } from './av-family-probe.mjs';

const seed = {
  'sbd.frontOffice.document.v1': JSON.stringify({ version: 1, clients: [{ id: 'c1', name: 'Acme', contact: '', notes: '' }], venues: [{ id: 'v1', name: 'Grand Hall', location: '', notes: '' }], jobs: [{ id: 'j1', name: 'Spring Gala', clientId: 'c1', venueId: 'v1', stage: 'Advance', nextAction: '', updates: [] }] }),
  'sbd.avLighting.v1': JSON.stringify({ schema: 'system-by-dave.av-lighting.v1', jobId: 'j1', meta: { showName: 'Spring Gala', venue: '', lead: '' }, items: [{ id: 'f0', unit: '1', fixture: 'Wash', position: '', mode: '', universe: '', address: '', channel: '', dimmer: '', color: '', focus: '', status: 'ready', notes: '' }, { id: 'f1', unit: '12', fixture: 'Spot', position: '', mode: '', universe: '', address: '', channel: '', dimmer: '', color: '', focus: '', status: 'issue', notes: 'Lamp out' }] }),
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
  const lightingRail = page.locator('.sbd-rail [data-rail-ref="console:lighting"]');
  await lightingRail.waitFor();
  await page.waitForFunction(() => document.querySelector('.sbd-rail [data-rail-ref="console:lighting"]')?.getAttribute('data-issue-count') === '1');
  assert.equal(await lightingRail.getAttribute('data-issue-count'), '1');
  assert.match(await lightingRail.getAttribute('aria-label'), /Lighting, 1 open issue/);
  assert.equal(await lightingRail.locator('.sbd-rail__issue-count').textContent(), '1');
  const railBox = await lightingRail.boundingBox();
  assert.ok(railBox && railBox.height >= 44, `Rail entry stays a 44 px target: ${JSON.stringify(railBox)}`);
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

  // A row opens the panel that holds its source record and selects that exact row.
  await rows.first().click();
  await page.locator('[data-panel="fixtures"]').waitFor();
  const spot = page.locator('[data-panel="fixtures"] [data-record-id="f1"]');
  await spot.waitFor();
  assert.equal(await spot.getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('[data-panel="fixtures"] [data-record-id="f0"]').getAttribute('aria-pressed'), 'false');
  assert.equal(await spot.evaluate(node => node.classList.contains('is-issue-source')), true);
  assert.match(await page.locator('footer.message').textContent(), /"Unit 12 Spot" is selected/);
  for (const [width, height] of [[1440, 900], [375, 812]]) {
    await page.setViewportSize({ width, height });
    const metrics = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, h: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight }));
    assert.ok(metrics.w <= metrics.cw && metrics.h <= metrics.ch, `page does not scroll at ${width}: ${JSON.stringify(metrics)}`);
  }
  assert.deepEqual(await snapshot(), before, 'opening a derived issue writes to no plan');

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('sbd:rail-open-panel', { cancelable: true, detail: { type: 'suite:issues' } })));
  await panel.waitFor();
  await panel.getByLabel('Standalone issue title').fill('Radio pack missing');
  await panel.getByLabel('Standalone severity').selectOption('watch');
  await panel.getByLabel('Standalone detail').fill('Spare pack not in the case');
  await panel.getByRole('button', { name: 'Add issue' }).click();
  await panel.locator('[data-standalone]').waitFor();
  assert.match(await panel.locator('[data-standalone]').textContent(), /Radio pack missing/);
  assert.match(await panel.locator('[data-standalone]').textContent(), /Standalone · Watch · watch/);
  const stored = JSON.parse(await page.evaluate(() => localStorage.getItem('sbd.avSuite.issues.v1')));
  assert.equal(stored.version, 1);
  assert.equal(stored.items[0].title, 'Radio pack missing');
  await panel.getByRole('button', { name: 'Resolve' }).click();
  await page.waitForFunction(() => !document.querySelector('.suite-issues [data-standalone]'));
  assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('sbd.avSuite.issues.v1'))).items[0].resolved, true);

  await panel.getByLabel('Standalone issue title').fill('Gaffer tape gone');
  await panel.getByRole('button', { name: 'Add issue' }).click();
  await panel.locator('[data-standalone]').waitFor();
  await panel.getByRole('button', { name: 'Remove' }).click();
  await page.waitForFunction(() => !document.querySelector('.suite-issues [data-standalone]'));
  assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('sbd.avSuite.issues.v1'))).items.some(item => item.title === 'Gaffer tape gone'), false);

  await page.evaluate(() => {
    const plan = JSON.parse(localStorage.getItem('sbd.avLighting.v1'));
    plan.items = plan.items.map(item => item.id === 'f1' ? { ...item, status: 'ready' } : item);
    localStorage.setItem('sbd.avLighting.v1', JSON.stringify(plan));
    window.dispatchEvent(new StorageEvent('storage', { key: 'sbd.avLighting.v1' }));
  });
  await page.waitForFunction(() => !document.querySelector('.sbd-rail [data-rail-ref="console:lighting"]')?.getAttribute('data-issue-count'));
  assert.equal(await lightingRail.locator('.sbd-rail__issue-count').count(), 0);
  assert.deepEqual(errors, []);
  console.log('PASS All issues panel: lists saved-plan issues with job, names an unreadable plan, filters, selects the source row, shows live Rail counts, logs standalone issues, and leaves plans unchanged');
} finally { await browser.close(); await site.close(); }
