#!/usr/bin/env node
// Show Timer: countdown, warning, final seconds, overrun, and the stage view.
// Teleprompter: a typed script scrolls at the speed shown, pauses, resumes and restarts.
// Show tools: one visit to any of them is enough to reopen it without a connection.
// Serves the staged site, so run `npm run build` first.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../_sites/avbydave', import.meta.url)));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = createServer(async (request, response) => {
  try {
    const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
    const file = normalize(join(root, path.endsWith('/') ? `${path}index.html` : path));
    if (!file.startsWith(root)) throw new Error('outside root');
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }); response.end(body);
  } catch { response.writeHead(404); response.end('not found'); }
});
await new Promise(ready => server.listen(0, '127.0.0.1', ready));
const base = `http://127.0.0.1:${server.address().port}`;
const channel = process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {};
const browser = await chromium.launch({ headless: true, ...channel, args: process.argv.includes('--no-sandbox') ? ['--no-sandbox'] : [] });

async function timerJourney(viewport) {
  const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.clock.install({ time: new Date('2027-01-04T19:00:00') });
  await page.goto(`${base}/show-timer.html`);
  const display = page.locator('#timerDisplay'), label = page.locator('#stateLabel');
  const shows = async (state, words, time) => {
    await page.waitForFunction(want => document.body.dataset.timerState === want, state);
    assert.equal(await label.textContent(), words);
    assert.match(await display.innerText(), time);
  };
  await page.locator('#durationInput').fill('20s');
  await page.locator('#applyDurationBtn').click();
  await page.locator('#dangerInput').fill('5');
  await page.locator('#dangerInput').press('Tab');
  await page.locator('#warningInput').fill('10');
  await page.locator('#warningInput').press('Tab');
  await shows('normal', 'Ready', /00:20$/);

  if (!await page.locator('#stageBtn').isVisible()) await page.getByRole('tab', { name: 'Adjust' }).click();
  await page.locator('#stageBtn').click();
  await page.locator('body.stage-view').waitFor();
  for (const hidden of ['.topbar', '.side']) assert.equal(await page.locator(hidden).first().isVisible(), false, `${hidden} is hidden in stage view`);
  const box = await display.boundingBox();
  assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width + 1 && box.y + box.height <= viewport.height + 1, 'the whole clock is on screen');
  assert.ok(await page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight && document.scrollingElement.scrollWidth <= innerWidth), 'stage view does not scroll');

  // The clock keeps its warnings while stage view is open.
  await page.keyboard.press('Space');
  await shows('normal', 'Running', /00:(20|19)$/);
  await page.clock.runFor(11000);
  await shows('warning', 'Warning', /00:0[89]$/);
  await page.clock.runFor(5000);
  await shows('danger', 'Final seconds', /00:0[34]$/);
  await page.clock.runFor(6000);
  await shows('overrun', 'Overrun', /00:0[123]$/);
  assert.match(await display.innerText(), /^[+-]/, 'overrun time is signed');

  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.body.classList.contains('stage-view'));
  assert.ok(await page.locator('.side').first().isVisible(), 'controls return after stage view');
  await page.keyboard.press('r');
  await shows('normal', 'Ready', /00:20$/);
  await context.close();
}

async function teleprompterJourney() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(`${base}/teleprompter.html`);
  if (!await page.locator('#scriptRich').isVisible()) await page.locator('#editBtn').click();
  await page.locator('#scriptRich').fill(Array.from({ length: 120 }, (_, line) => `Line ${line + 1}. Good evening, and welcome to the show.`).join('\n'));
  await page.locator('#playBtn').click();
  assert.match(await page.locator('#readerInner').innerText(), /Line 120\./, 'the whole typed script is on the reader');
  const shown = Number(await page.locator('#speedOut').textContent());
  assert.ok(shown > 0, 'a speed is shown');
  // Time and distance are read in the same frame, so a slow machine does not look like a slow scroll.
  const offset = () => page.evaluate(() => -new DOMMatrix(getComputedStyle(document.querySelector('#readerInner')).transform).m42);
  const pace = await page.evaluate(() => new Promise(done => {
    const inner = document.querySelector('#readerInner'), read = () => -new DOMMatrix(getComputedStyle(inner).transform).m42;
    let first, last, moved = 0, spent = 0;
    const frame = now => {
      const at = read();
      // The reader caps one step at a tenth of a second on purpose; leave those frames out.
      if (last && now - last.now < 90) { moved += at - last.at; spent += now - last.now; }
      first ??= now; last = { now, at };
      if (now - first < 2500) requestAnimationFrame(frame); else done(moved / spent * 1000);
    };
    requestAnimationFrame(frame);
  }));
  assert.ok(Math.abs(pace - shown) / shown < 0.1, `scrolls at ${pace.toFixed(1)} px a second, shows ${shown}`);

  await page.keyboard.press('Space');
  await page.locator('#playBtn[aria-pressed="false"]').waitFor();
  const held = await offset();
  await page.waitForTimeout(400);
  assert.equal(await offset(), held, 'paused text holds still');
  assert.ok(held > 0, 'pause keeps the place');
  await page.keyboard.press('Space');
  await page.locator('#playBtn[aria-pressed="true"]').waitFor();
  await page.waitForTimeout(400);
  const resumed = await offset();
  assert.ok(resumed > held && resumed < held + shown * 3, 'resumes from where it paused');
  await page.keyboard.press('Space');
  await page.locator('#playBtn[aria-pressed="false"]').waitFor();
  await page.keyboard.press('r');
  await page.waitForFunction(() => Math.abs(new DOMMatrix(getComputedStyle(document.querySelector('#readerInner')).transform).m42) < 1);
  await context.close();
  return pace.toFixed(1);
}

// `proof` is something the page draws itself, so a bare cached shell does not pass.
const TOOLS = [
  ['cue-sheet.html', '#callerViewTab'],
  ['teleprompter.html', 'body:has(#markerSelect option) #playBtn'],
  ['show-timer.html', 'body[data-timer-state] #timerDisplay'],
  ['stage-plot.html', '#plotSurface .item-symbol'],
  ['equipment-lab/', '.splash-card'],
];
const alsoSaved = [['learn/', 'a[href*="video-sdi-cable-reach"]'], ['learn/video-sdi-cable-reach/', 'h1']];

async function saveByVisiting([path, proof]) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto(`${base}/${path}`);
  await page.locator(proof).first().waitFor({ timeout: 15000 });
  await page.waitForFunction(() => document.documentElement.dataset.workspaceOffline === 'ready', null, { timeout: 90000 })
    .catch(() => { throw new Error(`/${path} did not save itself for offline use`); });
  return [path, context];
}

try {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) await timerJourney(viewport);
  console.log('PASS show timer: countdown, warning, final seconds, overrun and stage view at two sizes');
  console.log(`PASS teleprompter: a typed script scrolls at the speed shown (${await teleprompterJourney()} px a second), pauses, resumes and restarts`);

  const saved = [];
  saved.push(...await Promise.all(TOOLS.map(saveByVisiting)));
  // Stop the server as well: offline emulation alone does not cover the worker's own requests.
  await new Promise(done => { server.close(done); server.closeAllConnections(); });
  for (const [path, context] of saved) {
    await context.setOffline(true);
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const check = async ([target, proof]) => {
      await page.goto(`${base}/${target}`);
      await page.locator(proof).first().waitFor();
      assert.deepEqual(errors, [], `/${target} opens offline without errors`);
    };
    await check(TOOLS.find(tool => tool[0] === path));
    // Any one tool saves the whole set, Learn included.
    if (path === 'show-timer.html') for (const other of [...TOOLS, ...alsoSaved]) await check(other);
    await context.close();
  }
  console.log(`PASS offline: ${TOOLS.map(tool => '/' + tool[0]).join(', ')} each reopen after one visit, and one visit also saves Learn`);

} finally { await browser.close(); server.close(); }
