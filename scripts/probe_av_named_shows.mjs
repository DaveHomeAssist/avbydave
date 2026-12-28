#!/usr/bin/env node
// Named shows: existing single-plan data migrates without loss, and two named
// shows (new + duplicate) survive save, switch and reload with isolated departments.
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { FAMILIES, serveFamilies } from './av-family-probe.mjs';
import { closeTopics, recallPanel, savePack, suiteTopic } from './av-menu-journey.mjs';

const SHOW_OPS = FAMILIES['show-ops'];
const VIDEO = FAMILIES.video;
const AUDIO = FAMILIES.audio;
const KEYS = {
  showOps: SHOW_OPS.key,
  video: VIDEO.key,
  audio: AUDIO.key,
  issues: 'sbd.avSuite.issues.v1',
  calculator: 'avCalculator.v1',
  shows: 'sbd.avSuite.shows.v1',
};

const LEGACY = {
  showOps: { schema: 'system-by-dave.show-ops.v1', show: 'River Gala', date: '2026-12-28', notes: 'Keep every field', rooms: [], crew: [], tasks: [], roomCheckSources: [], taskBoardSources: [], crewCallSources: [] },
  audio: { schema: 'system-by-dave.av-audio.v1', title: 'River Gala audio', channels: [], speakers: [], imports: [] },
  video: {
    schema: 'system-by-dave.av-video.v1', id: 'video-1', title: 'River Gala video', meta: { venue: 'Hall A' },
    routes: [], modules: { patch: true, checks: true, backups: true, displays: true, cameras: true, playback: true },
    displays: [], shots: [], cues: [], imports: [], graphDevices: [], graphPositions: {},
  },
  calculator: { v: 1, delayDistance: 123, extraField: 'keep-me' },
  issues: { version: 1, items: [{ id: 'i1', title: 'Dock power', severity: 'blocking', status: 'issue', owner: 'Sam' }] },
};

const site = await serveFamilies();
const channel = process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {};
const browser = await chromium.launch({ headless: true, ...channel, args: process.argv.includes('--no-sandbox') ? ['--no-sandbox'] : [] });
const artifacts = '/opt/cursor/artifacts';
await mkdir(artifacts, { recursive: true });

async function namedPlan(page, pack, value) {
  const family = FAMILIES[pack];
  await page.goto(`${site.base}/av/?app=${pack}`);
  await page.locator(`.suite-app[data-active-app="${pack}"]`).waitFor();
  await recallPanel(page, family.document);
  await page.getByLabel(family.field, { exact: true }).fill(value);
  await savePack(page);
  await page.waitForFunction(({ key, field, value }) => {
    const doc = JSON.parse(localStorage.getItem(key) || 'null');
    if (!doc) return false;
    if (field === 'show') return doc.show === value;
    if (field === 'title') return doc.title === value;
    return false;
  }, { key: family.key, field: pack === 'show-ops' ? 'show' : 'title', value });
}

async function switchShow(page, name) {
  await page.getByLabel('Active show').selectOption({ label: name });
  await page.locator('.suite-app').waitFor();
}

try {
  const migrate = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await migrate.addInitScript(seed => {
    localStorage.setItem('sbd.showOps.document.v1', JSON.stringify(seed.showOps));
    localStorage.setItem('sbd.avAudio.v1', JSON.stringify(seed.audio));
    localStorage.setItem('sbd.avVideo.v1', JSON.stringify(seed.video));
    localStorage.setItem('avCalculator.v1', JSON.stringify(seed.calculator));
    localStorage.setItem('sbd.avSuite.issues.v1', JSON.stringify(seed.issues));
    localStorage.setItem('av-theme-mode.v1', 'light');
    localStorage.setItem('sbd.avSuite.job.v1', 'job-1');
  }, LEGACY);
  const migratePage = await migrate.newPage();
  migratePage.setDefaultTimeout(20000);
  const migrateErrors = [];
  migratePage.on('pageerror', error => migrateErrors.push(error.message));
  await migratePage.goto(`${site.base}/av/?app=show-ops`);
  await migratePage.locator('.suite-app[data-active-app="show-ops"]').waitFor();
  const migrated = await migratePage.evaluate(keys => ({
    showOps: JSON.parse(localStorage.getItem(keys.showOps) || 'null'),
    audio: JSON.parse(localStorage.getItem(keys.audio) || 'null'),
    video: JSON.parse(localStorage.getItem(keys.video) || 'null'),
    calculator: JSON.parse(localStorage.getItem(keys.calculator) || 'null'),
    issues: JSON.parse(localStorage.getItem(keys.issues) || 'null'),
    theme: localStorage.getItem('av-theme-mode.v1'),
    job: localStorage.getItem('sbd.avSuite.job.v1'),
    registry: JSON.parse(localStorage.getItem(keys.shows) || 'null'),
  }), KEYS);
  assert.deepEqual(migrated.showOps, LEGACY.showOps);
  assert.deepEqual(migrated.audio, LEGACY.audio);
  assert.deepEqual(migrated.video, LEGACY.video);
  assert.deepEqual(migrated.calculator, LEGACY.calculator);
  assert.deepEqual(migrated.issues, LEGACY.issues);
  assert.equal(migrated.theme, 'light');
  assert.equal(migrated.job, 'job-1');
  assert.equal(migrated.registry.schemaVersion, 1);
  assert.equal(migrated.registry.shows.length, 1);
  assert.equal(migrated.registry.shows[0].name, 'River Gala');
  assert.deepEqual(migrated.registry.shows[0].show.departments['show-ops'], LEGACY.showOps);
  assert.deepEqual(migrated.registry.shows[0].show.departments.audio, LEGACY.audio);
  assert.deepEqual(migrated.registry.shows[0].show.departments.video, LEGACY.video);
  assert.deepEqual(migrated.registry.shows[0].show.departments.calculator, LEGACY.calculator);
  assert.deepEqual(migrated.registry.shows[0].show.issues, LEGACY.issues);
  assert.equal(await migratePage.getByLabel('Active show').inputValue().then(async id => migratePage.getByLabel('Active show').locator(`option[value="${id}"]`).textContent()), 'River Gala');
  assert.deepEqual(migrateErrors, []);
  await migrate.close();

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', dialog => dialog.accept());

  await namedPlan(page, 'show-ops', 'Hall A');
  await namedPlan(page, 'video', 'Hall A video');
  await namedPlan(page, 'audio', 'Hall A audio');
  await page.goto(`${site.base}/av/?app=workspace`);
  await page.locator('.suite-app').waitFor();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('sbd:rail-open-panel', { cancelable: true, detail: { type: 'suite:issues' } })));
  await page.locator('.suite-issues').waitFor();
  await page.getByLabel('Standalone issue title').fill('Hall A dock');
  await page.getByRole('button', { name: 'Add issue', exact: true }).click();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('sbd.avSuite.issues.v1') || '{}').items?.[0]?.title === 'Hall A dock');

  await suiteTopic(page, 'Project');
  await page.locator('dialog.topic-menu[open]').getByRole('button', { name: 'Rename show', exact: true }).click();
  const rename = page.locator('dialog.suite-show-dialog[open]');
  await rename.waitFor();
  await rename.getByLabel('Named show name').fill('Hall A');
  await rename.getByRole('button', { name: 'Save name', exact: true }).click();
  await rename.waitFor({ state: 'hidden' });
  await closeTopics(page);
  assert.equal(await page.getByLabel('Active show').locator('option:checked').textContent(), 'Hall A');

  await suiteTopic(page, 'Project');
  await page.locator('dialog.topic-menu[open]').getByRole('button', { name: 'New show', exact: true }).click();
  await page.locator('.suite-app').waitFor();
  await page.waitForFunction(() => localStorage.getItem('sbd.showOps.document.v1') === null && localStorage.getItem('sbd.avVideo.v1') === null);
  assert.equal(await page.evaluate(() => localStorage.getItem('sbd.avAudio.v1')), null);
  assert.equal(await page.evaluate(() => localStorage.getItem('sbd.avSuite.issues.v1')), null);

  await namedPlan(page, 'show-ops', 'Hall B');
  await namedPlan(page, 'video', 'Hall B video');
  await suiteTopic(page, 'Project');
  await page.locator('dialog.topic-menu[open]').getByRole('button', { name: 'Rename show', exact: true }).click();
  await rename.waitFor();
  await rename.getByLabel('Named show name').fill('Hall B');
  await rename.getByRole('button', { name: 'Save name', exact: true }).click();
  await rename.waitFor({ state: 'hidden' });
  await closeTopics(page);

  await suiteTopic(page, 'Project');
  await page.locator('dialog.topic-menu[open]').getByRole('button', { name: 'Duplicate show', exact: true }).click();
  await page.locator('.suite-app').waitFor();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('sbd.showOps.document.v1') || '{}').show === 'Hall B');
  assert.equal(await page.getByLabel('Active show').locator('option:checked').textContent(), 'Copy of Hall B');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('sbd.avVideo.v1')).title), 'Hall B video');

  await namedPlan(page, 'show-ops', 'Hall B copy');
  await page.reload();
  await page.locator('.suite-app').waitFor();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('sbd.showOps.document.v1')).show), 'Hall B copy');

  await switchShow(page, 'Hall A');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('sbd.showOps.document.v1') || '{}').show === 'Hall A');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('sbd.avVideo.v1')).title), 'Hall A video');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('sbd.avAudio.v1')).title), 'Hall A audio');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('sbd.avSuite.issues.v1')).items[0].title), 'Hall A dock');

  await switchShow(page, 'Hall B');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('sbd.showOps.document.v1') || '{}').show === 'Hall B');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('sbd.avVideo.v1')).title), 'Hall B video');
  assert.equal(await page.evaluate(() => localStorage.getItem('sbd.avAudio.v1')), null);
  assert.equal(await page.evaluate(() => localStorage.getItem('sbd.avSuite.issues.v1')), null);

  await switchShow(page, 'Copy of Hall B');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('sbd.showOps.document.v1') || '{}').show === 'Hall B copy');
  await page.reload();
  await page.locator('.suite-app').waitFor();
  assert.equal(await page.getByLabel('Active show').locator('option:checked').textContent(), 'Copy of Hall B');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('sbd.showOps.document.v1')).show), 'Hall B copy');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('sbd.avVideo.v1')).title), 'Hall B video');

  const registry = await page.evaluate(() => JSON.parse(localStorage.getItem('sbd.avSuite.shows.v1')));
  assert.equal(registry.shows.length, 3);
  assert.deepEqual(registry.shows.map(show => show.name).sort(), ['Copy of Hall B', 'Hall A', 'Hall B']);

  await page.screenshot({ path: `${artifacts}/named-shows-switcher-1440.png`, fullPage: false });
  await suiteTopic(page, 'Project');
  await page.locator('dialog.topic-menu[open]').screenshot({ path: `${artifacts}/named-shows-project-menu-1440.png` });
  await closeTopics(page);

  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(`${site.base}/av/?app=show-ops`);
  await page.locator('.suite-app[data-active-app="show-ops"]').waitFor();
  const mobile = await page.evaluate(() => {
    const select = document.querySelector('.suite-show-switch select');
    const box = select?.getBoundingClientRect();
    return {
      width: box?.width || 0,
      height: box?.height || 0,
      overflow: document.documentElement.scrollWidth > innerWidth + 1,
      name: select?.selectedOptions[0]?.textContent || '',
    };
  });
  assert.ok(mobile.height >= 44, `mobile show switcher height ${mobile.height}`);
  assert.ok(mobile.width >= 44, `mobile show switcher width ${mobile.width}`);
  assert.equal(mobile.overflow, false, '320 px console does not scroll sideways');
  assert.equal(mobile.name, 'Copy of Hall B');
  await page.screenshot({ path: `${artifacts}/named-shows-switcher-320.png`, fullPage: false });

  await suiteTopic(page, 'Project');
  const whole = page.waitForEvent('download');
  await page.locator('dialog.topic-menu[open]').getByRole('button', { name: 'Export whole show', exact: true }).click();
  const file = await whole;
  assert.equal(file.suggestedFilename(), 'av-show.json');
  const bundle = JSON.parse(await readFile(await file.path(), 'utf8'));
  assert.equal(bundle.showName, 'Copy of Hall B');
  assert.equal(bundle.show.departments['show-ops'].show, 'Hall B copy');
  assert.equal(bundle.show.departments.video.title, 'Hall B video');

  assert.deepEqual(errors, []);
  await context.close();
  console.log('PASS named shows migrate without loss; new, duplicate, switch and reload keep each show isolated');
} finally {
  await browser.close();
  await site.close();
}
