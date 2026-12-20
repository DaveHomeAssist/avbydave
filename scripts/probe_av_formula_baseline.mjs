// Pins what AV Calculator and the LED Wall Calculator show for fixed inputs, so moving a formula
// into js/av-formulas-core.js cannot change a displayed number (reconciliation B4).
// Run with --write to record scripts/fixtures/av-formula-baseline.json; otherwise it compares.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { serveFamilies } from './av-family-probe.mjs';

const FIXTURE = new URL('./fixtures/av-formula-baseline.json', import.meta.url);
const led = { ledMode: 'layout', ledProductName: 'Probe P2.9', ledPitchMm: 2.9, ledCabinetWidthMm: 500, ledCabinetHeightMm: 500, ledCabinetPixelsWide: 172, ledCabinetPixelsHigh: 172, ledCabinetRotation: '0', ledCabinetsWide: 8, ledCabinetsHigh: 5, ledTargetWidthFt: 16, ledTargetHeightFt: 9, ledTargetWidthPx: 1920, ledTargetHeightPx: 1080, ledClosestViewer: 12, ledClosestViewerUnit: 'ft' };
export const CASES = [
  ['led-layout', 'led-wall-calculator.html', led],
  ['led-target-size', 'led-wall-calculator.html', { ...led, ledMode: 'targetSize', ledTargetWidthFt: 21.5, ledTargetHeightFt: 11.2 }],
  ['led-target-raster', 'led-wall-calculator.html', { ...led, ledMode: 'targetRaster', ledTargetWidthPx: 3840, ledTargetHeightPx: 1080 }],
  ['led-rotated', 'led-wall-calculator.html', { ...led, ledCabinetHeightMm: 1000, ledCabinetPixelsHigh: 344, ledCabinetRotation: '90', ledCabinetsWide: 6, ledCabinetsHigh: 4 }],
  ['led-pitch-derived', 'led-wall-calculator.html', { ...led, ledPitchMm: 3.9, ledCabinetPixelsWide: null, ledCabinetPixelsHigh: null, ledCabinetsWide: 10, ledCabinetsHigh: 6, ledClosestViewer: 2, ledClosestViewerUnit: 'm' }],
  ['led-fine-pitch-close', 'led-wall-calculator.html', { ...led, ledPitchMm: 1.5, ledCabinetWidthMm: 600, ledCabinetHeightMm: 337.5, ledCabinetPixelsWide: 400, ledCabinetPixelsHigh: 225, ledCabinetsWide: 5, ledCabinetsHigh: 5, ledClosestViewer: 30 }],
  ['projection-16x9', 'av-calculator.html', { screenWidth: 16, aspectRatio: 1.7777778, throwRatio: 1.5, throwDistance: 26 }],
  ['projection-short', 'av-calculator.html', { screenWidth: 12, aspectRatio: 1.6, throwRatio: 0.8, throwDistance: 9.6 }],
  ['projection-long', 'av-calculator.html', { screenWidth: 30, aspectRatio: 2.39, throwRatio: 3.2, throwDistance: 110 }],
  ['projection-4x3', 'av-calculator.html', { screenWidth: 9, aspectRatio: 1.3333333, throwRatio: 2, throwDistance: 15 }],
  ['projection-no-distance', 'av-calculator.html', { screenWidth: 20, aspectRatio: 1.7777778, throwRatio: 1.2, throwDistance: 0 }],
  ['power-amps', 'av-calculator.html', { powerMethod: 'amps', deviceAmps: 4.2, deviceCount: 3, voltage: 120, circuitAmps: 20 }],
  ['power-watts', 'av-calculator.html', { powerMethod: 'watts', deviceWatts: 750, powerFactor: 0.9, deviceCount: 4, voltage: 120, circuitAmps: 20 }],
  ['power-watts-208', 'av-calculator.html', { powerMethod: 'watts', deviceWatts: 1800, powerFactor: 0.95, deviceCount: 2, voltage: 208, circuitAmps: 30 }],
  ['power-watts-230', 'av-calculator.html', { powerMethod: 'watts', deviceWatts: 320, powerFactor: 0.6, deviceCount: 12, voltage: 230, circuitAmps: 16 }],
  ['power-watts-no-pf', 'av-calculator.html', { powerMethod: 'watts', deviceWatts: 500, powerFactor: 0, deviceCount: 2, voltage: 120, circuitAmps: 15 }],
];
const VOLATILE = new Set(['saveStatus']);
async function snapshot(browser, base) {
  const out = {};
  for (const [name, path, state] of CASES) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(raw => { try { localStorage.setItem('avCalculator.v1', raw); } catch { /* storage refused */ } }, JSON.stringify(state));
    await page.goto(`${base}/${path}`);
    await page.waitForFunction(() => document.readyState === 'complete');
    await page.waitForTimeout(250);
    out[name] = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[id]')]
      .filter(el => !el.children.length && !/^(INPUT|SELECT|TEXTAREA|BUTTON|OPTION|SCRIPT|STYLE|A|LABEL|TITLE|META|LINK)$/.test(el.tagName) && el.textContent.trim())
      .map(el => [el.id, el.textContent.replace(/\s+/g, ' ').trim()])));
    for (const id of VOLATILE) delete out[name][id];
    assert.deepEqual(errors, [], `${name}: page errors`);
    await context.close();
  }
  return out;
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const site = await serveFamilies();
  const channel = process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {};
  const browser = await chromium.launch({ headless: true, ...channel, args: ['--no-sandbox'] });
  try {
    const now = await snapshot(browser, site.base);
    if (process.argv.includes('--write')) { await writeFile(FIXTURE, JSON.stringify(now, null, 1) + '\n'); console.log(`Wrote ${CASES.length} cases.`); }
    else {
      const pinned = JSON.parse(await readFile(FIXTURE, 'utf8'));
      for (const [name] of CASES) { assert.ok(Object.keys(pinned[name] || {}).length > 5, `${name}: no pinned outputs`); assert.deepEqual(now[name], pinned[name], `${name}: displayed results changed`); }
      console.log(`PASS ${CASES.length} calculator cases show the pinned results`);
    }
  } finally { await browser.close(); await site.close(); }
}
