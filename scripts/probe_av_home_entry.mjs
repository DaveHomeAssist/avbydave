#!/usr/bin/env node
// avbydave.com home page: the "Get behind the console" entry is visible, keyboard reachable, opens /av/,
// leads the actions with "Send the show brief" kept as the secondary action, and the page stays free of
// console errors and sideways scrolling at desktop and phone widths. Direct Tools links open Learn,
// Teleprompter, Show Timer, Cue Sheet and StagePlotter on the staged site.
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STAGED = join(ROOT, '_sites', 'avbydave');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml',
};
const DIRECT_TOOLS = [
  { name: 'Learn', href: '/learn/', title: /Learn/, ready: 'h1' },
  { name: 'Teleprompter', href: '/teleprompter.html', title: /Teleprompter/, ready: '#teleprompter-workspace' },
  { name: 'Show Timer', href: '/show-timer.html', title: /Show Timer/, ready: '#mainLabel' },
  { name: 'Cue Sheet', href: '/cue-sheet.html', title: /Cue Sheet/, ready: 'h1' },
  { name: 'StagePlotter', href: '/stage-plot.html', title: /StagePlotter/, ready: '#pageTitle' },
];
const VIEWPORTS = [[1440, 900], [390, 844], [320, 640]];
const SHOWS_KEY = 'sbd.avSuite.shows.v1';
const SHOWS_VALUE = '{"probe":"q027-home-links"}';

if (!existsSync(join(STAGED, 'index.html'))) {
  const staged = spawnSync(process.execPath, [join(ROOT, 'scripts', 'stage_domain_sites.mjs'), '--out', join(ROOT, '_sites')], {
    cwd: ROOT, stdio: 'inherit',
  });
  assert.equal(staged.status, 0, 'staging _sites/avbydave for the home page probe');
}

const server = createServer(async (request, response) => {
  let file = resolve(STAGED, '.' + decodeURIComponent(new URL(request.url, 'http://probe').pathname));
  if (file !== STAGED && !file.startsWith(STAGED + sep)) return response.writeHead(403).end();
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' }).end(body);
  } catch {
    response.writeHead(404).end('not found');
  }
});
await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
const base = `http://127.0.0.1:${server.address().port}`;
const launch = { headless: true, args: ['--no-sandbox'] };
if (process.env.CHROME_BIN) launch.executablePath = process.env.CHROME_BIN;
const browser = await chromium.launch(launch);
let checked = 0;

function watchErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) errors.push(message.text()); });
  return errors;
}

async function assertNoOverflow(page, width, label) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 0, `${label}: no sideways scrolling at ${width} (over by ${overflow}px)`);
}

try {
  const events = await fetch(base + '/js/sbd-events.js');
  const launchConfig = await fetch(base + '/js/sbd-launch-config.js');
  assert.equal(events.status, 200, 'analytics hook js/sbd-events.js is published');
  assert.equal(launchConfig.status, 200, 'js/sbd-launch-config.js is published');
  assert.match(await launchConfig.text(), /analytics:\s*\{/, 'launch config keeps its analytics block');

  for (const [width, height] of VIEWPORTS) {
    const context = await browser.newContext({ viewport: { width, height } });
    await context.addInitScript(([key, value]) => { localStorage.setItem(key, value); }, [SHOWS_KEY, SHOWS_VALUE]);
    const page = await context.newPage();
    const errors = watchErrors(page);
    const home = await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
    assert.equal(home?.status(), 200, `home page responds at ${width}`);
    const entry = page.getByRole('link', { name: /^Get behind the console/ });
    await entry.waitFor({ state: 'visible', timeout: 5000 });
    assert.equal(await entry.getAttribute('href'), '../av/', `entry points at the console at ${width}`);
    const box = await entry.boundingBox();
    assert.ok(box && box.height >= 43.5, `entry is a full-size target at ${width}`);
    assert.ok(box.x >= 0 && box.x + box.width <= width, `entry sits inside the viewport at ${width}`);
    const actions = await page.locator('#overview .actions a').evaluateAll((links) => links.map((a) => ({ text: a.textContent.replace(/\s+/g, ' ').trim(), cls: a.className })));
    assert.match(actions[0].text, /^Get behind the console/);
    assert.match(actions[0].cls, /primary/);
    assert.match(actions[1].text, /^Send the show brief/);
    assert.match(actions[1].cls, /secondary/);
    await page.keyboard.press('Tab');
    let reached = false;
    for (let step = 0; step < 14 && !reached; step += 1) {
      reached = await page.evaluate(() => document.activeElement?.id === 'getBehindConsole');
      if (!reached) await page.keyboard.press('Tab');
    }
    assert.ok(reached, `entry takes keyboard focus at ${width}`);
    const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    assert.notEqual(outline, 'none', 'focused entry shows a focus ring');
    await assertNoOverflow(page, width, 'home');

    await page.getByRole('link', { name: 'Tools', exact: true }).click();
    await page.locator('#tools').waitFor({ state: 'visible', timeout: 5000 });
    const toolsNav = page.getByRole('navigation', { name: 'Learn and show tools' });
    await toolsNav.waitFor({ state: 'visible', timeout: 5000 });
    for (const tool of DIRECT_TOOLS) {
      const link = toolsNav.getByRole('link', { name: tool.name, exact: true });
      await link.waitFor({ state: 'visible', timeout: 5000 });
      assert.equal(await link.getAttribute('href'), tool.href, `${tool.name} href at ${width}`);
      await page.waitForFunction((label) => {
        const link = [...document.querySelectorAll('.home-direct-tools a')].find((node) => node.textContent.trim() === label);
        if (!link) return false;
        const box = link.getBoundingClientRect();
        return box.width >= 43.5 && box.height >= 43.5 && getComputedStyle(link).opacity === '1';
      }, tool.name, { timeout: 5000 });
      const target = await link.boundingBox();
      assert.ok(target && target.height >= 43.5 && target.width >= 43.5, `${tool.name} is a 44px target at ${width} (${JSON.stringify(target)})`);
      assert.ok(target.x >= 0 && target.x + target.width <= width + 0.5, `${tool.name} sits inside the viewport at ${width}`);
    }
    await assertNoOverflow(page, width, 'tools');

    // Contact: the brief form writes the visitor's email and sends nothing itself.
    await page.getByRole('link', { name: 'Contact', exact: true }).click();
    const send = page.getByRole('link', { name: /^Email your brief/ });
    await send.waitFor({ state: 'visible', timeout: 5000 });
    await page.getByLabel('Show date').fill('March 3 & 4');
    await page.getByLabel('Role needed').fill('Projection + LED');
    await page.getByLabel('What the show needs from video').fill('Two screens\nOne camera');
    const mail = new URL(await send.getAttribute('href'));
    const mailField = (name) => decodeURIComponent(mail.search.match(new RegExp(`[?&]${name}=([^&]*)`))[1]);
    assert.equal(mail.protocol + mail.pathname, 'mailto:avbydave@gmail.com', 'the brief goes to the public address');
    assert.equal(mailField('subject'), 'Show brief: March 3 & 4');
    assert.match(mailField('body'), /Role needed: Projection \+ LED\r\n/);
    assert.match(mailField('body'), /needs from video: Two screens/);
    for (const name of ['Production experience', 'Rehearsal review', 'Projection study', 'Field Notes']) {
      assert.ok(await page.getByRole('navigation', { name: 'Work you can open' }).getByRole('link', { name }).isVisible(), `${name} is offered at ${width}`);
    }
    await page.getByRole('button', { name: 'Copy brief' }).click();
    await page.waitForFunction(() => /^(Brief copied|Copy did not work)/.test(document.querySelector('#briefStatus').textContent));
    await assertNoOverflow(page, width, 'contact');
    assert.equal(await page.evaluate((key) => localStorage.getItem(key), SHOWS_KEY), SHOWS_VALUE, `saved shows stay intact at ${width}`);
    assert.deepEqual(errors, [], `no console errors on home at ${width}`);

    await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
    await entry.waitFor({ state: 'visible', timeout: 5000 });
    await page.keyboard.press('Tab');
    reached = false;
    for (let step = 0; step < 14 && !reached; step += 1) {
      reached = await page.evaluate(() => document.activeElement?.id === 'getBehindConsole');
      if (!reached) await page.keyboard.press('Tab');
    }
    assert.ok(reached, `entry takes keyboard focus again at ${width}`);
    await page.keyboard.press('Enter');
    await page.waitForURL(/\/av\/(\?|$)/, { timeout: 8000 });
    assert.ok(new URL(page.url()).pathname === '/av/', 'Enter on the entry opens the console');
    await context.close();
    checked += 1;
  }

  for (const [width, height] of [[1440, 900], [390, 844]]) {
    for (const tool of DIRECT_TOOLS) {
      const context = await browser.newContext({ viewport: { width, height } });
      const page = await context.newPage();
      const errors = watchErrors(page);
      await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
      await page.getByRole('link', { name: 'Tools', exact: true }).click();
      const link = page.getByRole('navigation', { name: 'Learn and show tools' }).getByRole('link', { name: tool.name, exact: true });
      await link.waitFor({ state: 'visible', timeout: 5000 });
      const [response] = await Promise.all([
        page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 10000 }),
        link.click(),
      ]);
      assert.equal(response?.status(), 200, `${tool.name} responds 200 at ${width}`);
      assert.equal(new URL(page.url()).pathname, tool.href, `${tool.name} opens ${tool.href} at ${width}`);
      assert.match(await page.title(), tool.title, `${tool.name} title at ${width}`);
      await page.locator(tool.ready).first().waitFor({ state: 'attached', timeout: 8000 });
      const bodyText = await page.locator('body').innerText();
      assert.match(bodyText, new RegExp(tool.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), `${tool.name} renders its name at ${width}`);
      await assertNoOverflow(page, width, tool.name);
      assert.deepEqual(errors, [], `no console errors on ${tool.name} at ${width}`);
      await context.close();
      checked += 1;
    }
  }

  console.log(`av home entry: ${checked} checks passed`);
} finally {
  await browser.close();
  server.close();
}
