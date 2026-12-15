import assert from 'node:assert/strict';
import { test } from 'node:test';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

// Dave's decision (Dec 15 2026): every page opens dark on a first visit. Saved choices keep working.
const root = path.resolve(import.meta.dirname, '..');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.woff2': 'font/woff2' };

async function serve() {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    let file = path.join(root, decodeURIComponent(url.pathname));
    if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
    if (url.pathname.endsWith('/')) file = path.join(file, 'index.html');
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }).end(body);
    } catch { res.writeHead(404).end('not found'); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return server;
}

test('Rehearsal Capture opens dark with nothing saved and keeps saved choices', async t => {
  const server = await serve();
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined, executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined });
  t.after(async () => { await browser.close(); server.close(); });

  // First visit, system prefers light: still dark, and dark before the first paint.
  const fresh = await browser.newContext({ colorScheme: 'light' });
  const page = await fresh.newPage();
  const early = [];
  await page.addInitScript(() => {
    const record = () => { (window.__themeAtParse ||= []).push(document.documentElement.dataset.theme); };
    document.addEventListener('readystatechange', record);
    new MutationObserver(record).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  });
  await page.goto(base + '/rehearsal-capture/');
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  const seen = await page.evaluate(() => window.__themeAtParse || []);
  assert.ok(!seen.includes('light'), 'the page never shows the light theme first: ' + JSON.stringify(seen));
  assert.equal(await page.evaluate(() => localStorage.getItem('av-theme-mode.v1')), null, 'a default is not saved as a choice');
  const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const [r, g, b] = background.match(/\d+/g).map(Number);
  assert.ok(r + g + b < 200, 'the dark background is dark: ' + background);
  await fresh.close();

  // Saved choices: the console's White and Black, plus the viewer's own light, dark and system.
  for (const [saved, expected, scheme] of [['white', 'light', 'dark'], ['black', 'dark', 'light'], ['light', 'light', 'dark'], ['dark', 'dark', 'light'], ['system', 'dark', 'dark'], ['system', 'light', 'light']]) {
    const context = await browser.newContext({ colorScheme: scheme });
    const saver = await context.newPage();
    await saver.addInitScript(value => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('av-theme-mode.v1', value); sessionStorage.setItem('seeded', '1'); } } catch {} }, saved);
    await saver.goto(base + '/rehearsal-capture/');
    assert.equal(await saver.locator('html').getAttribute('data-theme'), expected, saved + ' with a ' + scheme + ' system opens ' + expected);
    await saver.reload();
    assert.equal(await saver.locator('html').getAttribute('data-theme'), expected, saved + ' survives a reload');
    await context.close();
  }
});
