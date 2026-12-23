#!/usr/bin/env node
// pixelforge/ moved to GitHub Pages on 2026-12-23. Its pages here forward there, but the old editor kept an
// unsaved draft in this origin's IndexedDB (PixelForge db, drafts store, PixelForge.autosave.v3), which the new
// origin cannot read. With no draft the pages redirect at once; with one they offer it as a .pforge download
// (the shape File, Open Project reads: v3, raster layers as data:image URLs) and redirect once it was taken.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TARGET = 'https://davehomeassist.github.io/PixelForge/';
const SEED = '/__probe_seed__.html';
const server = createServer(async (request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, 'http://probe').pathname);
  if (pathname === SEED) return response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end('<!doctype html><title>seed</title>');
  let file = resolve(ROOT, '.' + pathname);
  if (file !== ROOT && !file.startsWith(ROOT + sep)) return response.writeHead(403).end();
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': extname(file) === '.html' ? 'text/html; charset=utf-8' : 'application/octet-stream' }).end(body);
  } catch {
    response.writeHead(404).end('not found');
  }
});
await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
const base = `http://127.0.0.1:${server.address().port}`;
const launch = { headless: true, args: ['--no-sandbox'] };
if (process.env.CHROME_BIN) launch.executablePath = process.env.CHROME_BIN;
const browser = await chromium.launch(launch);

async function fresh() {
  const context = await browser.newContext({ acceptDownloads: true });
  await context.route('https://davehomeassist.github.io/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>PixelForge</title>' }));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return { context, page, errors };
}

async function seedDraft(page, savedAt) {
  await page.goto(base + SEED);
  await page.evaluate(async (savedAt) => {
    const canvas = document.createElement('canvas');
    canvas.width = 4; canvas.height = 4;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#d63031'; ctx.fillRect(0, 0, 4, 4);
    const blob = await new Promise((done) => canvas.toBlob(done, 'image/png'));
    const db = await new Promise((done, fail) => {
      const req = indexedDB.open('PixelForge', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('drafts');
      req.onsuccess = () => done(req.result);
      req.onerror = () => fail(req.error);
    });
    await new Promise((done, fail) => {
      const tx = db.transaction('drafts', 'readwrite');
      tx.objectStore('drafts').put({ savedAt, project: { v: 3, w: 4, h: 4, aid: 'r1', layers: [
        { id: 'r1', name: 'Background', type: 'raster', visible: true, opacity: 1, blend: 'source-over', locked: false, ox: 0, oy: 0, contentHint: 'background', blob },
        { id: 'v1', name: 'Box', type: 'vector', visible: true, opacity: 1, blend: 'source-over', shapes: [{ id: 's1', type: 'rect', x: 0, y: 0, w: 2, h: 2 }] },
      ] } }, 'PixelForge.autosave.v3');
      tx.oncomplete = done; tx.onerror = () => fail(tx.error);
    });
    db.close();
  }, savedAt);
}

let checked = 0;
try {
  // No draft: every page goes straight to its GitHub Pages route, and the probe leaves no database behind.
  for (const [file, route] of [['pixelforge/', ''], ['pixelforge/index.html#/templates', '#/templates'], ['pixelforge/editor.html', '#/editor'], ['pixelforge/PixelForge%20Guide.html', '#/guide']]) {
    const { context, page, errors } = await fresh();
    await page.goto(`${base}/${file}`);
    await page.waitForURL(TARGET + route, { timeout: 8000 });
    await page.goto(base + SEED);
    const names = await page.evaluate(async () => (await indexedDB.databases()).map((db) => db.name));
    assert.deepEqual(names, [], `${file} creates no PixelForge database when none existed`);
    assert.deepEqual(errors, [], `${file} has no page errors`);
    await context.close();
    checked += 1;
  }

  // A draft: the page stays, offers the download, the file opens as a v3 project, and later visits redirect.
  {
    const { context, page, errors } = await fresh();
    const savedAt = Date.UTC(2026, 11, 20, 15, 0);
    await seedDraft(page, savedAt);
    await page.goto(`${base}/pixelforge/editor.html`);
    const download = page.getByRole('link', { name: 'Download draft (.pforge)' });
    await download.waitFor({ state: 'visible', timeout: 8000 });
    await page.waitForTimeout(3500);
    assert.equal(new URL(page.url()).origin, base, 'a page holding a draft does not redirect on its own');
    assert.ok(await page.getByRole('link', { name: 'Continue to PixelForge' }).isVisible(), 'continue link is offered');
    const [file] = await Promise.all([page.waitForEvent('download'), download.click()]);
    assert.equal(file.suggestedFilename(), 'pixelforge-draft-2026-12-20.pforge');
    const project = JSON.parse(await readFile(await file.path(), 'utf8'));
    assert.equal(project.v, 3);
    assert.equal(project.w, 4);
    assert.equal(project.layers.length, 2);
    assert.match(project.layers[0].data, /^data:image\/png;base64,/, 'raster layer is carried as a data:image URL');
    assert.equal(project.layers[0].blob, undefined, 'no blob key is left in the file');
    assert.equal(project.layers[1].shapes[0].type, 'rect', 'vector layers pass through unchanged');
    // Downloading alone proves nothing (the save dialog may be cancelled): Continue keeps the offer for next time.
    await page.getByRole('link', { name: 'Continue to PixelForge' }).click();
    await page.waitForURL(TARGET + '#/editor', { timeout: 8000 });
    await page.goto(`${base}/pixelforge/`);
    await download.waitFor({ state: 'visible', timeout: 8000 });
    const saved = page.getByRole('button', { name: 'I saved the file, stop asking' });
    assert.equal(await saved.isVisible(), false, 'stop asking appears only after a download');
    await Promise.all([page.waitForEvent('download'), download.click()]);
    await saved.click();
    await page.waitForURL(TARGET, { timeout: 8000 });
    await page.goto(`${base}/pixelforge/guide.html`);
    await page.waitForURL(TARGET + '#/guide', { timeout: 8000 });
    assert.deepEqual(errors, [], 'no page errors with a draft');
    await context.close();
    checked += 1;
  }

  // A newer draft than the one taken is offered again.
  {
    const { context, page } = await fresh();
    await seedDraft(page, 1000);
    await page.evaluate(() => localStorage.setItem('PixelForge.draftExported', '999'));
    await page.goto(`${base}/pixelforge/index.html#/home`);
    await page.getByRole('link', { name: 'Download draft (.pforge)' }).waitFor({ state: 'visible', timeout: 8000 });
    await page.getByRole('link', { name: 'Continue to PixelForge' }).click();
    await page.waitForURL(TARGET, { timeout: 8000 });
    await context.close();
    checked += 1;
  }
  console.log(`pixelforge redirect: ${checked} cases passed`);
} finally {
  await browser.close();
  server.close();
}
