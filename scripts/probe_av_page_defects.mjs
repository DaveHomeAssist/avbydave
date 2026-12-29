#!/usr/bin/env node
// Tool text is 12px or larger, Stickers and Privacy keep the page itself still,
// and one visit to the console guide is enough to open it offline.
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
const TOOLS = ['', 'av/', 'av-calculator.html', 'boxlens/', 'console-guide/', 'cue-sheet.html', 'equipment-lab/', 'ProjectorThrow/', 'ProjectorThrow/Stage3D.html', 'gear-reference.html', 'led-wall-calculator.html', 'ontrack.html', 'show-timer.html', 'stage-plot.html', 'teleprompter.html'];
const smallText = () => {
  const found = new Set(), walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode.parentElement;
    // Diagram text scales with its drawing. Zero hides a label behind an icon.
    if (!walker.currentNode.data.trim() || !node || node.closest('svg,script,style,noscript,template')) continue;
    const size = parseFloat(getComputedStyle(node).fontSize);
    if (size > 0 && size < 12) found.add(`${node.tagName.toLowerCase()}.${node.className} ${size}px "${node.textContent.trim().slice(0, 30)}"`);
  }
  return [...found].slice(0, 5);
};
const pageScroll = () => document.scrollingElement.scrollHeight - innerHeight;
try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
    const page = await context.newPage();
    for (const tool of TOOLS) {
      await page.goto(`${base}/${tool}`); await page.waitForTimeout(400);
      assert.deepEqual(await page.evaluate(smallText), [], `/${tool} at ${viewport.width}px has text under 12px`);
    }
    for (const path of ['stickers/', 'privacy-policy.html', 'privacy/']) {
      await page.goto(`${base}/${path}`); await page.waitForTimeout(300);
      assert.ok(await page.evaluate(pageScroll) <= 0, `/${path} scrolls the page at ${viewport.width}px`);
    }
    await page.goto(`${base}/privacy-policy.html#cookies`);
    await page.getByRole('heading', { name: 'Cookies', exact: true }).waitFor();
    await page.getByRole('tab', { name: 'Choices and contact' }).click();
    await page.getByRole('heading', { name: 'Contact', exact: true }).scrollIntoViewIfNeeded();
    await page.goto(`${base}/stickers/`);
    await page.getByRole('link', { name: 'Download Color Bars SVG' }).scrollIntoViewIfNeeded();
    assert.ok(await page.getByRole('link', { name: 'Download Color Bars SVG' }).isVisible());
    await context.close();
  }
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${base}/console-guide/`);
  await page.waitForFunction(() => document.documentElement.dataset.workspaceOffline === 'ready', null, { timeout: 90000 });
  await context.setOffline(true);
  await new Promise(done => { server.close(done); server.closeAllConnections(); });
  const later = await context.newPage();
  await later.goto(`${base}/console-guide/`);
  await later.getByRole('heading', { name: 'Lighting Console Spec Guide' }).waitFor();
  await later.locator('#cg-body tr').first().waitFor();
  console.log('PASS page defects: text size, page scroll and the offline console guide');
} finally { await browser.close(); server.close(); }
