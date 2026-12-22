// Gear Reference sheets and Equipment Lab models link to each other for every device in
// data/gear/device-links.json (reconciliation B1).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { serveFamilies } from './av-family-probe.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const links = JSON.parse(await readFile(resolve(ROOT, 'data/gear/device-links.json'), 'utf8')).devices.filter(row => row.gearId && row.labId);
const gear = JSON.parse(await readFile(resolve(ROOT, 'data/gear/index.json'), 'utf8')).entries;
const lab = JSON.parse(await readFile(resolve(ROOT, 'equipment-lab/runtime/catalog.json'), 'utf8')).entries;
const site = await serveFamilies();
const channel = process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {};
const browser = await chromium.launch({ headless: true, ...channel, args: ['--no-sandbox'] });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(() => { try { localStorage.setItem('sbd.avSuite.intro.v1', 'dismissed'); } catch { /* storage refused */ } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  assert.ok(links.length >= 7);
  for (const row of links) {
    const sheet = gear.find(entry => entry.id === row.gearId), model = lab.find(entry => entry.inventoryId === row.labId);
    // Sheet to model.
    await page.goto(`${site.base}/gear-reference.html?gear=${row.gearId}`);
    const toLab = page.locator('#labLink');
    await page.waitForFunction(() => !document.getElementById('labLink').hidden);
    assert.equal(await toLab.getAttribute('href'), `equipment-lab/?equipment=${row.labId}`);
    assert.match(await toLab.getAttribute('aria-label'), new RegExp(`Inspect the ${sheet.displayName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} 3D model`));
    // Model to sheet, in the console. Equipment Lab is a lazy pack: the shell
    // first paints the placeholder title "Equipment Lab" until the chunk loads.
    await page.goto(`${site.base}/av/?app=equipment-lab&equipment=${row.labId}`);
    await page.locator('.suite-app[data-active-app="equipment-lab"]').waitFor();
    await page.waitForFunction(name => document.querySelector('.suite-plan')?.getAttribute('title') === name, model.name);
    assert.equal(await page.locator('.suite-plan').getAttribute('title'), model.name);
    const toSheet = page.locator('[data-panel="inspector"]').getByRole('link', { name: 'Field sheet' });
    assert.equal(await toSheet.getAttribute('href'), `/gear-reference.html?gear=${row.gearId}`);
    console.log(`PASS ${row.gearId} <-> ${row.labId}`);
  }
  // The model link lands on the right record on the Lab's own page.
  await page.goto(`${site.base}/equipment-lab/?equipment=${links[0].labId}`);
  await page.getByRole('heading', { name: lab.find(entry => entry.inventoryId === links[0].labId).name }).first().waitFor();
  // A sheet with no model shows no link, and a model with no sheet shows none either.
  const unlinked = gear.find(entry => entry.sheetStatus === 'authored' && !links.some(row => row.gearId === entry.id));
  await page.goto(`${site.base}/gear-reference.html?gear=${unlinked.id}`);
  await page.waitForFunction(() => !document.getElementById('gearSelect').disabled && document.querySelectorAll('#railNav button').length > 0);
  assert.equal(await page.locator('#labLink').isHidden(), true);
  const unlinkedModel = lab.find(entry => entry.inventoryId === 'C02');
  await page.goto(`${site.base}/av/?app=equipment-lab&equipment=C02`);
  await page.locator('.suite-app[data-active-app="equipment-lab"]').waitFor();
  await page.waitForFunction(name => document.querySelector('.suite-plan')?.getAttribute('title') === name, unlinkedModel.name);
  await page.locator('[data-panel="inspector"]').waitFor();
  assert.equal(await page.locator('[data-panel="inspector"]').getByRole('link', { name: 'Field sheet' }).count(), 0);
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.goto(`${site.base}/gear-reference.html?gear=${links[0].gearId}`);
    await page.waitForFunction(() => !document.getElementById('labLink').hidden);
    assert.equal(await page.locator('#labLink').isVisible(), true, `model link is visible at ${width}`);
    const metrics = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, h: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight }));
    assert.ok(metrics.w <= metrics.cw && metrics.h <= metrics.ch, `Gear Reference does not scroll at ${width}: ${JSON.stringify(metrics)}`);
  }
  assert.deepEqual(errors, []);
  console.log(`PASS device links: ${links.length} devices link both ways; unlinked records show no link`);
} finally { await browser.close(); await site.close(); }
