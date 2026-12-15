#!/usr/bin/env node
// Check a staged avbydave.com site (scripts/stage_domain_sites.mjs --out _sites)
// before it deploys:
//   node scripts/verify_published_site.mjs _sites/avbydave
// - CNAME is avbydave.com and source.json names this repository.
// - Every sitemap URL is a published file.
// - Every HTML page links favicon.svg, favicon.ico and apple-touch-icon.png
//   (the few files listed in FAVICON_EXCEPTIONS were published that way before
//   the split and are tracked as follow-ups).
// - The privacy policy and its noindex /privacy/ alias are published.
// - The home page's "Get behind the console" entry links the console at /av/.
// - The Field Kit stays at $12 on its Stripe Payment Link; $19 never appears.
// - The analytics hook (js/sbd-events.js and the launch config's analytics block)
//   stays published. This only checks it is present; it never blocks analytics.
// - The owner's private email address never appears.
import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve(process.argv[2] || '_sites/avbydave');
const problems = [];
const fail = (message) => problems.push(message);
const has = (rel) => fs.existsSync(path.join(dir, rel));
const text = (rel) => fs.readFileSync(path.join(dir, rel), 'utf8');

const FAVICON_EXCEPTIONS = new Set([
  // Hash-pinned Equipment Lab package file; changing it needs a new package release.
  'equipment-lab/data/models/cartoni.maxima30.reference/checklist.html',
]);
const PRIVATE_EMAIL = ['daverobertson', '9353@gmail.com'].join('');

function walk(rel = '') {
  const out = [];
  for (const entry of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const child = rel ? rel + '/' + entry.name : entry.name;
    if (entry.isDirectory()) out.push(...walk(child));
    else out.push(child);
  }
  return out;
}

if (!fs.existsSync(dir)) {
  console.error('FAIL: ' + dir + ' does not exist; run node scripts/stage_domain_sites.mjs --out _sites first.');
  process.exit(1);
}
const files = walk();

if (!has('CNAME') || text('CNAME').trim() !== 'avbydave.com') fail('CNAME is not avbydave.com.');
if (!has('source.json')) fail('source.json is missing.');
else if (JSON.parse(text('source.json')).sourceRepository !== 'DaveHomeAssist/avbydave') fail('source.json does not name DaveHomeAssist/avbydave.');

const sitemap = has('sitemap.xml') ? text('sitemap.xml') : '';
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (!locs.length) fail('sitemap.xml lists no pages.');
for (const loc of locs) {
  const url = new URL(loc);
  if (url.origin !== 'https://avbydave.com') { fail('sitemap URL off-site: ' + loc); continue; }
  let rel = decodeURIComponent(url.pathname).replace(/^\//, '');
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  if (!has(rel)) fail('sitemap URL has no published file: ' + loc);
}

for (const rel of files.filter((f) => /\.html?$/i.test(f))) {
  const html = text(rel);
  const ok = /href="[^"]*favicon\.svg"/.test(html) && /href="[^"]*favicon\.ico"/.test(html) && /href="[^"]*apple-touch-icon\.png"/.test(html);
  if (!ok && !FAVICON_EXCEPTIONS.has(rel)) fail('favicon links missing: ' + rel);
}
for (const icon of ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png']) if (!has(icon)) fail(icon + ' is not published.');

if (!has('privacy-policy.html')) fail('privacy-policy.html is not published.');
if (!has('privacy/index.html')) fail('/privacy/ alias is not published.');
else {
  const alias = text('privacy/index.html');
  if (!/<meta[^>]+name="robots"[^>]+noindex/i.test(alias)) fail('/privacy/ alias is not noindex.');
  if (!/rel="canonical"[^>]+privacy-policy\.html/i.test(alias) && !/privacy-policy\.html[^>]+rel="canonical"/i.test(alias)) fail('/privacy/ alias has no canonical link to privacy-policy.html.');
}

if (!has('av/index.html')) fail('the console at /av/ is not published.');
const home = has('index.html') ? text('index.html') : '';
if (!/id="getBehindConsole"[^>]*href="[^"]*av\/"/.test(home) && !/href="[^"]*av\/"[^>]*id="getBehindConsole"/.test(home)) fail('home page has no "Get behind the console" link to /av/.');

// First visits open dark everywhere (Dave, Dec 15 2026). Saved choices still win.
const DARK_DEFAULTS = [
  ['index.html', /<html[^>]*data-av-theme="black"/],
  ['blog/index.html', /<html[^>]*data-theme="dark"/],
  ['equipment-lab/index.html', /<html[^>]*data-av-theme="dark"/],
  ['ontrack.html', /<html[^>]*data-av-theme="dark"/],
  ['ProjectorThrow/index.html', /saved !== "light"/],
  ['ProjectorThrow/Stage3D.html', /saved!=='light'/]
];
for (const [rel, pattern] of DARK_DEFAULTS) {
  if (!has(rel)) fail(rel + ' is not published.');
  else if (!pattern.test(text(rel))) fail('first visit does not default to dark: ' + rel);
}

if (!has('field-kit/index.html')) fail('field-kit/ is not published.');
const launch = has('js/sbd-launch-config.js') ? text('js/sbd-launch-config.js') : '';
if (!/priceLabel:\s*'\$12'/.test(launch)) fail('Field Kit price label is not $12.');
if (!/provider:\s*'stripe',\s*url:\s*'https:\/\/buy\.stripe\.com\//.test(launch)) fail('Field Kit checkout is not a Stripe Payment Link.');
if (!/analytics:\s*\{/.test(launch)) fail('the launch config lost its analytics block.');
if (!has('js/sbd-events.js')) fail('js/sbd-events.js (analytics hook) is not published.');

for (const rel of files.filter((f) => /\.(html?|js|mjs|json|xml|txt|css|md|csv)$/i.test(f))) {
  const body = text(rel);
  if (body.toLowerCase().includes(PRIVATE_EMAIL)) fail('private email address in ' + rel);
  if (/\.html?$/i.test(rel) && /\$19\b/.test(body) && /field kit/i.test(body)) fail('$19 Field Kit price in ' + rel);
}

if (problems.length) {
  problems.forEach((p) => console.error('FAIL ' + p));
  process.exit(1);
}
console.log('avbydave.com staged site verified: ' + files.length + ' files, ' + locs.length + ' sitemap URLs.');
