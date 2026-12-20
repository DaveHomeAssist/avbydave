// Show Board timeline in the AV by Dave console (Show Ops, show-ops/timeline.mjs):
// paste a schedule, see sessions, pinch windows and the turn stack, mark a
// session checked, Save, reload, and confirm the page itself never scrolls.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, join, extname, sep } from 'node:path';
import { chromium } from 'playwright';
import { selectView, recallPanel, viewNames, savePack } from './av-menu-journey.mjs';

const root = resolve(import.meta.dirname, '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = createServer(async (req, res) => {
  let file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://probe').pathname));
  if (!file.startsWith(root + sep)) return res.writeHead(403).end();
  try { if ((await stat(file)).isDirectory()) file = join(file, 'index.html'); res.writeHead(200, { 'content-type': mime[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(await readFile(file)); }
  catch { res.writeHead(404).end(); }
});
await new Promise(ready => server.listen(0, '127.0.0.1', ready));
const base = `http://127.0.0.1:${server.address().port}`;
const channel = process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {};
const browser = await chromium.launch({ headless: true, ...channel, args: ['--no-sandbox'] });
const schedule = 'FALL GALA DAY 1\n\nBallroom A\n8:00 to 9:30 Breakfast keynote\n9:45 to 11:15 Panel\n11:30 to 1:00 Lunch\n1:15 to 2:45 Awards CANCELLED\n3:00 to 4:30 Breakout\n\nBallroom B\n8:00 to 9:30 Track 1\n9:50 to 11:15 Track 2\n11:30 to 12:30 Track 3\n\nSalon C\nGreen room, no AV';
try {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height } });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    await page.goto(`${base}/av/?app=show-ops`);
    await page.locator('.suite-app[data-active-app="show-ops"]').waitFor();
    assert.ok((await viewNames(page)).includes('Show board'), 'Show Ops offers the Show board view');
    await recallPanel(page, 'Project');
    await page.locator('textarea[name="schedule-text"]').fill(schedule);
    await page.locator('input[name="schedule-date"]').fill('2026-07-31');
    await page.getByRole('button', { name: 'Read schedule', exact: true }).click();
    assert.match(await page.locator('#schedule-preview').textContent(), /3 rooms · 8 sessions · 1 cancelled/);
    await page.locator('#confirm-schedule').click();
    await selectView(page, 'Show board');
    const timeline = page.locator('.console-panel[data-panel="timeline"]');
    await timeline.waitFor();
    assert.equal(await timeline.locator('.board-session').count(), 8);
    assert.equal(await timeline.locator('.board-session.cancelled').count(), 1);
    assert.ok(await timeline.locator('.board-pinch').count() > 0, 'pinch windows are drawn');
    assert.equal(await timeline.locator('.board-daytabs button[aria-pressed="true"]').textContent(), 'FALL GALA DAY 1');
    await timeline.locator('.board-session').first().click();
    await timeline.getByRole('button', { name: 'Mark checked', exact: true }).click();
    assert.equal(await timeline.locator('.board-session.checked').count(), 1);
    if (width > 800) {
      const turns = page.locator('.console-panel[data-panel="turns"]');
      assert.equal(await turns.locator('.board-stack li').count(), 7);
      assert.equal(await turns.locator('.board-stack li.pinched').count(), 4);
    }
    const scrolls = await page.evaluate(() => document.documentElement.scrollHeight > innerHeight + 1 || document.body.scrollHeight > innerHeight + 1);
    assert.equal(scrolls, false, `page scrolls at ${width}x${height}`);
    await savePack(page);
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('sbd.showOps.document.v1') || '{}').schedule?.days?.length === 1);
    await page.reload();
    await page.locator('.suite-app[data-active-app="show-ops"]').waitFor();
    await selectView(page, 'Show board');
    assert.equal(await page.locator('.console-panel[data-panel="timeline"] .board-session.checked').count(), 1, 'checked session survives Save and reload');
    assert.deepEqual(errors, []);
    await context.close();
  }
  console.log('PASS show board: paste, timeline, pinch windows, turn stack, checked session, Save and reload at 1440x900 and 390x844 with no page scroll');
} finally { await browser.close(); server.close(); }
