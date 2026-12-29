#!/usr/bin/env node
// Every department prints its own sheet with no app controls, and an eight cue
// Cue Sheet fits on two pages. Uses the invented show in the console fixtures.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { serveFamilies } from './av-family-probe.mjs';

const show = JSON.parse(await readFile(new URL('../apps/av-suite/src/fixtures/whole-show.json', import.meta.url), 'utf8'));
const DEPARTMENTS = {
  audio: ['Audio', 'sbd.avAudio.v1'], video: ['Video', 'sbd.avVideo.v1'], lighting: ['Lighting', 'sbd.avLighting.v1'],
  infrastructure: ['Power, Network & Cable', 'sbd.infrastructure.v1'], shop: ['The Shop', 'sbd.shop.v1'],
  'show-control': ['Show Control', 'sbd.showControl.v1'], 'front-office': ['Front Office', 'sbd.frontOffice.document.v1'], 'show-ops': ['Show Ops', 'sbd.showOps.document.v1'],
};
const names = doc => [...(doc.channels ?? []).map(row => row.source), ...(doc.routes ?? []).map(row => row.source), ...(doc.items ?? []).map(row => row.title ?? row.fixture),
  ...(doc.records ?? []).map(row => row.name), ...(doc.jobs ?? []).map(row => row.name), ...(doc.crew ?? []).map(row => row.name), ...(Array.isArray(doc.cues) ? doc.cues.map(row => row.action ?? row.file) : [])].filter(Boolean);
const pages = pdf => pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length ?? 0;
const output = process.env.AV_PRINT_OUTPUT;

const site = await serveFamilies();
const channel = process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {};
const browser = await chromium.launch({ headless: true, ...channel, args: process.argv.includes('--no-sandbox') ? ['--no-sandbox'] : [] });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(saved => { for (const [key, value] of Object.entries(saved)) if (localStorage.getItem(key) === null) localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)); }, show);
  const page = await context.newPage(); page.setDefaultTimeout(20000);
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  for (const [id, [label, key]] of Object.entries(DEPARTMENTS)) {
    await page.goto(`${site.base}/av/?app=${id}`);
    await page.locator(`.suite-app[data-active-app="${id}"]`).waitFor();
    const before = await page.evaluate(store => localStorage.getItem(store), key);
    const button = page.locator('.suite-utilities').getByRole('button', { name: `Print ${label}`, exact: true });
    for (const width of [1440, 1024, 768]) {
      await page.setViewportSize({ width, height: 900 });
      const fits = await page.evaluate(() => { const header = document.querySelector('.suite-header'); const right = innerWidth + 1; return document.documentElement.scrollWidth <= innerWidth && [...header.querySelectorAll('button')].filter(node => node.offsetWidth).every(node => { const box = node.getBoundingClientRect(); return box.right <= right && box.left >= 0; }); });
      assert.ok(fits, `${label}: header controls run off the page at ${width}px`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    const opened = page.waitForEvent('popup'); await button.click(); const sheet = await opened;
    sheet.on('pageerror', error => errors.push(error.message));
    await sheet.locator('h1').waitFor();
    const text = await sheet.locator('main').innerText();
    const expected = names(show[key]); assert.ok(expected.length, `${label}: fixture has records`);
    for (const name of expected) assert.ok(text.replace(/\s+/g, ' ').includes(name.replace(/\s+/g, ' ')), `${label}: "${name}" is on the sheet`);
    assert.ok(text.includes(label));
    assert.equal(await sheet.locator('main :is(button,input,select,textarea,nav,a)').count(), 0, `${label}: controls on the sheet`);
    await sheet.emulateMedia({ media: 'print' });
    assert.equal(await sheet.locator('button').isVisible(), false, `${label}: Print button left on paper`);
    assert.ok(await sheet.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${label}: sheet is wider than the page`);
    const pdf = await sheet.pdf({ preferCSSPageSize: true, ...(output ? { path: join(output, `${id}.pdf`) } : {}) });
    assert.ok(pages(pdf) >= 1 && pages(pdf) <= 2, `${label}: ${pages(pdf)} pages`);
    await sheet.close();
    assert.equal(await page.evaluate(store => localStorage.getItem(store), key), before, `${label}: printing changed saved data`);
    console.log(`ok ${label} · ${pages(pdf)} page(s)`);
  }

  // A blocked tab is reported rather than silently ignored.
  await page.evaluate(() => { window.open = () => null; });
  await page.locator('.suite-utilities').getByRole('button', { name: 'Print Show Ops', exact: true }).click();
  await page.getByText('Allow a new tab to open the printable sheet.').waitFor();

  const cue = await context.newPage(); cue.on('pageerror', error => errors.push(error.message));
  await cue.addInitScript(() => localStorage.setItem('cueSheet.v1', JSON.stringify({ schema: 'system-by-dave.cue-sheet.v2', title: 'Invented <Gala>', rows: Array.from({ length: 8 }, (_, index) => ({ id: `c${index}`, number: String(index + 1), time: `19:0${index}`, type: 'Video', layer: '1', action: `Roll package ${index + 1}, then hold on the last frame until the host reaches the lectern`, source: `Clip ${index + 1}`, owner: 'Playback', status: index ? 'Ready' : 'Done', notes: index === 7 ? 'https://example.com/'.padEnd(140, 'x') + ' Longer note: confirm audio with the A1 before the doors open, and keep the backup machine in step.' : 'Check audio' })) })));
  await cue.goto(`${site.base}/cue-sheet.html`);
  await cue.waitForFunction(() => document.querySelectorAll('#cueBody tr').length === 8);
  for (const format of ['Letter', 'A4']) {
    const pdf = await cue.pdf({ format, ...(output ? { path: join(output, `cue-${format}.pdf`) } : {}) });
    assert.ok(pages(pdf) <= 2, `Cue Sheet: ${pages(pdf)} ${format} pages for 8 cues`);
    console.log(`ok Cue Sheet · 8 cues on ${pages(pdf)} ${format} page(s)`);
  }
  assert.equal(await cue.locator('.cue-print').count(), 0, 'the print copy is removed afterwards');
  await cue.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await cue.emulateMedia({ media: 'print' });
  assert.deepEqual(await cue.evaluate(() => [...document.body.children].filter(node => getComputedStyle(node).display !== 'none').map(node => node.className)), ['cue-print']);
  assert.ok(await cue.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'a long link stays on the page');
  const printed = await cue.locator('.cue-print').innerText();
  for (let index = 1; index <= 8; index += 1) assert.ok(printed.includes(`Roll package ${index},`));
  assert.ok(printed.includes('Invented <Gala>') && printed.includes('8 cues'));
  assert.deepEqual(errors, []);
  console.log('Print sheets passed.');
} finally { await browser.close(); await site.close(); }
