// Displays & Projection reads Throwline jobs and the LED Wall Calculator's wall (reconciliation C2).
// Each import is previewed, can be cancelled, is undone by Undo, and never writes to the planner.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serveFamilies } from './av-family-probe.mjs';
import { recallPanel } from './av-menu-journey.mjs';

const THROWLINE = 'throwline:jobs:v2';
const CALCULATOR = 'avCalculator.v1';
const state = { version: 4, unit: 'ftin', job: 'Main screen', w: 192, h: 108, familyId: 'pana-1chip', lensId: 'et-dle150', trA: 1.3, trB: 1.89, projectorModel: 'PT-RZ990', dist: 300 };
const summary = { screen: 'Main screen', size: "16' × 9'", aspect: '1.78:1', projector: 'PT-RZ990', lens: 'ET-DLE150 · 1.3 to 1.89:1', throwDistance: "25'" };
const jobs = { version: 2, jobs: [{ id: 'job-1', name: 'Main screen', savedAt: '2026-12-20T00:00:00.000Z', state, summary }, { id: 'job-2', name: 'Delay screen', savedAt: '2026-12-20T00:01:00.000Z', state: { ...state, job: 'Delay screen', w: 120, h: 67.5 } }] };
const wall = { splRef: 100, ledMode: 'layout', ledProductName: 'Custom P2.9 500 mm', ledPitchMm: 2.9, ledCabinetWidthMm: 500, ledCabinetHeightMm: 500, ledCabinetPixelsWide: 172, ledCabinetPixelsHigh: 172, ledCabinetRotation: '0', ledCabinetsWide: 8, ledCabinetsHigh: 5, ledRefreshHz: 60 };

const site = await serveFamilies();
const channel = process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {};
const browser = await chromium.launch({ headless: true, ...channel, args: ['--no-sandbox'] });
try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const open = async () => { await page.goto(`${site.base}/av/?app=video`); await page.locator('.suite-app[data-active-app="video"]').waitFor(); };
    const panel = page.locator('.displays-layout');
    const cards = panel.locator('.route-list .route-card');
    const review = page.locator('dialog[aria-labelledby="import-title"]');
    const toast = text => page.getByText(text).first().waitFor();

    await open();
    await recallPanel(page, 'Displays');
    await panel.getByRole('button', { name: 'Import Throwline job', exact: true }).click();
    await toast(/No saved Throwline jobs in this browser/);
    await panel.getByRole('button', { name: 'Import LED wall', exact: true }).click();
    await toast(/No saved LED wall in this browser/);
    assert.equal(await cards.count(), 0, 'nothing is created without a source');

    await page.evaluate(({ a, b, jobs, wall }) => { localStorage.setItem(a, JSON.stringify(jobs)); localStorage.setItem(b, JSON.stringify(wall)); }, { a: THROWLINE, b: CALCULATOR, jobs, wall });
    const before = await page.evaluate(keys => keys.map(key => localStorage.getItem(key)), [THROWLINE, CALCULATOR]);

    // Two saved jobs: the operator picks one, reviews it, and can cancel.
    await panel.getByRole('button', { name: 'Import Throwline job', exact: true }).click();
    await panel.locator('.planner-jobs').waitFor();
    await panel.locator('.planner-jobs').getByRole('button', { name: 'Review job', exact: true }).click();
    await review.waitFor();
    assert.match(await review.textContent(), /Throwline · Main screen/);
    assert.match(await review.textContent(), /0 routes · 1 destinations/);
    await review.getByRole('button', { name: /^Cancel/ }).click();
    assert.equal(await cards.count(), 0, 'cancel leaves the plan unchanged');

    await panel.getByRole('button', { name: 'Import Throwline job', exact: true }).click();
    await panel.locator('.planner-jobs').getByRole('button', { name: 'Review job', exact: true }).click();
    await review.getByRole('button', { name: /^(Import|Add)/ }).click();
    await page.locator('.display-inspector').getByLabel('Screen name', { exact: true }).waitFor();
    const value = label => page.locator('.display-inspector').getByLabel(label, { exact: true }).inputValue();
    assert.equal(await value('Screen name'), 'Main screen');
    assert.equal(await value('Screen size'), "16' × 9'");
    assert.equal(await value('Aspect ratio'), '1.78:1');
    assert.equal(await value('Projector'), 'PT-RZ990');
    assert.equal(await value('Lens'), 'ET-DLE150 · 1.3 to 1.89:1');
    assert.equal(await value('Throw distance'), "25'");
    assert.match(await page.locator('.display-inspector .provenance').textContent(), /Imported from Throwline · Main screen/);
    if (viewport.width < 720) await page.getByRole('button', { name: 'Back to destinations', exact: true }).click();
    assert.equal(await cards.count(), 1);

    // The same job again is refused.
    await panel.getByRole('button', { name: 'Import Throwline job', exact: true }).click();
    await panel.locator('.planner-jobs').getByRole('button', { name: 'Review job', exact: true }).click();
    await review.getByRole('button', { name: /^(Import|Add)/ }).click();
    await toast(/already imported/);
    assert.equal(await cards.count(), 1, 'a repeat import adds nothing');

    // The LED wall arrives as a display record with its raster.
    await panel.getByRole('button', { name: 'Import LED wall', exact: true }).click();
    await review.waitFor();
    assert.match(await review.textContent(), /LED Wall Calculator · Custom P2\.9 500 mm wall/);
    await review.getByRole('button', { name: /^(Import|Add)/ }).click();
    await page.locator('.display-inspector').getByLabel('Resolution', { exact: true }).waitFor();
    assert.equal(await value('Resolution'), '1376 × 860');
    assert.equal(await value('Aspect ratio'), '8:5');
    assert.equal(await value('Refresh rate'), '60 Hz');
    assert.equal(await value('Display type'), 'LED wall');
    if (viewport.width < 720) await page.getByRole('button', { name: 'Back to destinations', exact: true }).click();
    assert.equal(await cards.count(), 2);

    // Undo removes the imported record.
    await page.keyboard.press('Control+z');
    await page.waitForFunction(() => document.querySelectorAll('.displays-layout .route-list .route-card').length === 1);

    assert.deepEqual(await page.evaluate(keys => keys.map(key => localStorage.getItem(key)), [THROWLINE, CALCULATOR]), before, 'the planners are read only');
    assert.equal(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), true, 'the page itself does not scroll');
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`PASS planner imports at ${viewport.width}x${viewport.height}`);
  }
} finally { await browser.close(); await site.close(); }
