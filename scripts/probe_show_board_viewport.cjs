// Show Board now lives in the Show Ops console. /show-board.html is a redirect
// stub; this probe follows it and checks the current board at a phone viewport.
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { readFile, stat } = require('node:fs/promises');
const { resolve, join, extname, sep } = require('node:path');
const { chromium, webkit } = require('playwright');

const root = resolve(__dirname, '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };

async function serve() {
  if (process.env.VIEWPORT_BASE) return { base: process.env.VIEWPORT_BASE, close() {} };
  const server = createServer(async (req, res) => {
    let file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://probe').pathname));
    if (!file.startsWith(root + sep)) return res.writeHead(403).end();
    try {
      if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
      res.writeHead(200, { 'content-type': mime[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(await readFile(file));
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(ready => server.listen(0, '127.0.0.1', ready));
  return { base: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

(async () => {
  const { selectView, recallPanel, viewNames, savePack } = await import('./av-menu-journey.mjs');
  const host = await serve();
  const browser = await (process.env.VIEWPORT_BROWSER === 'webkit' ? webkit.launch() : chromium.launch(process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : { channel: 'chrome' }));
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  try {
    await page.goto(host.base + 'show-board.html');
    await page.waitForURL(/\/av\/\?app=show-ops/);
    await page.locator('.suite-app[data-active-app="show-ops"]').waitFor();
    assert.equal(await page.locator('html').getAttribute('data-av-viewport'), null, 'retired show-board viewport marker stays unset');
    assert.equal(await page.locator('html').getAttribute('data-av-theme'), 'dark');
    assert.ok((await viewNames(page)).includes('Show board'), 'Show Ops offers the Show board view');
    await selectView(page, 'Show board');
    const timeline = page.locator('.console-panel[data-panel="timeline"]');
    await timeline.waitFor();
    await timeline.getByRole('button', { name: '+ Day' }).click();
    await timeline.locator('input[name="day-label"]').fill('Viewport fixture');
    await timeline.locator('input[name="day-date"]').fill('2026-07-31');
    await timeline.getByRole('button', { name: 'Add day', exact: true }).click();
    await timeline.locator('input[name="room-name"]').fill('Main');
    await timeline.locator('input[name="room-group"]').fill('Floor 1');
    await timeline.getByRole('button', { name: 'Add room', exact: true }).click();
    await timeline.locator('input[name="room-name"]').fill('Breakout');
    await timeline.locator('input[name="room-group"]').fill('Floor 2');
    await timeline.getByRole('button', { name: 'Add room', exact: true }).click();
    assert.equal(await timeline.locator('.board-room').count(), 2);
    await timeline.locator('.board-room').first().click();
    await timeline.locator('input[name="new-start"]').fill('09:00');
    await timeline.locator('input[name="new-end"]').fill('10:00');
    await timeline.locator('input[name="new-title"]').fill('Doors');
    await timeline.getByRole('button', { name: 'Add session', exact: true }).click();
    await timeline.locator('.board-session').first().click();
    await timeline.getByRole('button', { name: 'Mark checked', exact: true }).click();
    assert.equal(await timeline.locator('.board-session.checked').count(), 1);
    const geometry = await page.evaluate(() => {
      const workspace = document.getElementById('workspace').getBoundingClientRect();
      const board = document.querySelector('.console-panel[data-panel="timeline"]').getBoundingClientRect();
      const controls = [...document.querySelectorAll('.console-panel[data-panel="timeline"] button:not(.board-session)')].filter(n => n.getBoundingClientRect().height > 0).map(n => {
        const box = n.getBoundingClientRect();
        return { text: n.textContent.trim().slice(0, 32), w: box.width, h: box.height };
      });
      return {
        sideways: document.documentElement.scrollWidth > innerWidth + 1,
        pageScroll: document.documentElement.scrollHeight > innerHeight + 1,
        workspaceH: workspace.height,
        boardH: board.height,
        short: controls.filter(c => c.h < 44 || c.w < 44),
      };
    });
    assert.equal(geometry.sideways, false, 'show board does not scroll sideways at 375x812');
    assert.equal(geometry.pageScroll, false, 'show board page itself does not scroll at 375x812');
    assert.ok(geometry.workspaceH >= 812 * 0.3, `workspace squeezed to ${Math.round(geometry.workspaceH)}px`);
    assert.ok(geometry.boardH > 200, `timeline panel height ${Math.round(geometry.boardH)}px`);
    assert.deepEqual(geometry.short, [], `timeline controls below 44px: ${JSON.stringify(geometry.short)}`);
    await recallPanel(page, 'Turns');
    const turns = page.locator('.console-panel[data-panel="turns"]');
    await turns.waitFor();
    assert.match(await turns.innerText(), /Main last out/);
    await savePack(page);
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('sbd.showOps.document.v1') || '{}').schedule?.days?.[0]?.rooms?.length === 2);
    await page.getByRole('button', { name: 'Switch to light mode' }).click();
    await page.reload();
    await page.locator('.suite-app[data-active-app="show-ops"]').waitFor();
    assert.equal(await page.locator('html').getAttribute('data-av-theme'), 'light');
    await selectView(page, 'Show board');
    assert.equal(await page.locator('.console-panel[data-panel="timeline"] .board-room').count(), 2);
    assert.equal(await page.locator('.console-panel[data-panel="timeline"] .board-session.checked').count(), 1, 'checked session survives Save and reload');
    await page.emulateMedia({ media: 'print' });
    assert.ok(await page.locator('.suite-app').isVisible());
    assert.deepEqual(errors, []);
    console.log('PASS Show Board redirect, phone viewport board, rooms, session, turns, Save/reload, theme and print');
  } finally {
    await browser.close();
    host.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
