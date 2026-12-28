// Camera shots and playback cues can point at a Show Control cue by id (reconciliation B5).
// The saved run is read only; a link whose cue is gone is reported as a planning check.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serveFamilies } from './av-family-probe.mjs';
import { recallPanel, savePack } from './av-menu-journey.mjs';

const SHOW_CONTROL = 'sbd.showControl.v1';
const VIDEO = 'sbd.avVideo.v1';
// Named shows keep a copy of the saved departments and put it back when every live key is gone.
const NAMED_SHOWS = 'sbd.avSuite.shows.v1';
const run = cues => JSON.stringify({ schema: 'system-by-dave.show-control.v1', version: 1, title: 'Gala', cues, current: 0, held: false, notes: '', events: [] });
const cue = (id, number, action) => ({ id, number, time: '', action, owner: '', status: '', notes: '', sourceRow: {} });
const full = run([cue('cue-1', '1', 'House to half'), cue('cue-2', '2', 'Walk-in video')]);

const site = await serveFamilies();
const channel = process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {};
const browser = await chromium.launch({ headless: true, ...channel, args: ['--no-sandbox'] });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const open = async () => { await page.goto(`${site.base}/av/?app=video`); await page.locator('.suite-app[data-active-app="video"]').waitFor(); };
  const choosePreset = async (label, value) => {
    await page.getByRole('combobox', { name: label, exact: true }).click();
    await page.getByRole('listbox', { name: label, exact: true }).locator(`[role="option"][data-value="${value}"]`).click();
  };

  for (const [panel, title, add, field] of [['Cameras', 'Cameras', 'Add shot', 'Shot Cue'], ['Playback', 'Playback', 'Add cue', 'Playback Cue']]) {
    await open();
    await page.evaluate(keys => { for (const key of keys) localStorage.removeItem(key); }, [SHOW_CONTROL, VIDEO, NAMED_SHOWS]);
    await open();
    await recallPanel(page, panel);
    const layout = page.locator('.sequence-layout').filter({ has: page.getByRole('button', { name: add, exact: true }) });
    await layout.getByRole('button', { name: add, exact: true }).click();
    const editor = layout.locator('.sequence-inspector');
    await editor.getByLabel(field, { exact: true }).fill('LX 12');
    assert.equal(await editor.locator('.sequence-cue').count(), 0, `${panel}: no picker without a saved run; free text stays`);

    await page.evaluate(([key, raw]) => localStorage.setItem(key, raw), [SHOW_CONTROL, full]);
    await editor.getByLabel(field, { exact: true }).fill('LX 13');
    await editor.locator('.sequence-cue').waitFor();
    await choosePreset(`${title} linked cue`, 'cue-2');
    assert.match(await editor.locator('.sequence-cue').textContent(), /Linked to 2 · Walk-in video/);
    assert.equal(await editor.getByLabel(field, { exact: true }).inputValue(), '2', `${panel}: the cue text shows the linked number`);
    await savePack(page);
    const key = panel === 'Cameras' ? 'shots' : 'cues';
    await page.waitForFunction(([store, list]) => JSON.parse(localStorage.getItem(store) || '{}')[list]?.[0]?.cueId === 'cue-2', [VIDEO, key]);

    // The cue leaves the run: the link is kept and reported, never silently cleared.
    await page.evaluate(([store, raw]) => localStorage.setItem(store, raw), [SHOW_CONTROL, run([cue('cue-1', '1', 'House to half')])]);
    await open();
    await recallPanel(page, panel);
    const again = page.locator('.sequence-layout').filter({ has: page.getByRole('button', { name: add, exact: true }) });
    await again.locator('.route-card').first().click();
    await again.locator('.route-checks').getByText('Linked cue was removed').waitFor();
    assert.match(await again.getByRole('combobox', { name: `${title} linked cue`, exact: true }).textContent(), /Removed cue/);
    await choosePreset(`${title} linked cue`, '');
    assert.equal(await again.locator('.route-checks').getByText('Linked cue was removed').count(), 0);
    assert.equal(await again.locator('.sequence-inspector').getByLabel(field, { exact: true }).inputValue(), '2', `${panel}: unlinking keeps the text`);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), SHOW_CONTROL), run([cue('cue-1', '1', 'House to half')]), 'the run is read only');
    console.log(`PASS cue links in ${panel}`);
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); await site.close(); }
