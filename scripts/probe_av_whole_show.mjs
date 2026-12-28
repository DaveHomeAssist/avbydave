#!/usr/bin/env node
// Whole-show export restores every saved department in a clean browser.
// Restore previews replacements. Single-department files still import.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { FAMILIES, serveFamilies } from './av-family-probe.mjs';
import { closeTopics, recallPanel, savePack, suiteTopic } from './av-menu-journey.mjs';

const SHOW_OPS = FAMILIES['show-ops'];
const AUDIO = FAMILIES.audio;
const VIDEO = FAMILIES.video;
const LIGHTING = FAMILIES.lighting;
const KEYS = {
  showOps: SHOW_OPS.key,
  audio: AUDIO.key,
  video: VIDEO.key,
  lighting: LIGHTING.key,
  issues: 'sbd.avSuite.issues.v1',
};

const site = await serveFamilies();
const channel = process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {};
const browser = await chromium.launch({ headless: true, ...channel, args: process.argv.includes('--no-sandbox') ? ['--no-sandbox'] : [] });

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
    if (field === 'showName') return doc.meta?.showName === value;
    return false;
  }, { key: family.key, field: pack === 'show-ops' ? 'show' : pack === 'lighting' ? 'showName' : 'title', value });
}

try {
  const source = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await source.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  await namedPlan(page, 'show-ops', 'River Gala');
  await suiteTopic(page, 'Project');
  const departmentDownload = page.waitForEvent('download');
  await page.locator('dialog.topic-menu[open]').getByRole('button', { name: 'Export Show Ops', exact: true }).click();
  const departmentFile = await departmentDownload;
  assert.equal(departmentFile.suggestedFilename(), 'show-ops-backup.json');
  const downloadDir = await mkdtemp(join(tmpdir(), 'av-whole-show-'));
  const departmentPath = join(downloadDir, 'show-ops-backup.json');
  await writeFile(departmentPath, await readFile(await departmentFile.path()));
  const departmentRaw = await readFile(departmentPath, 'utf8');
  assert.equal(JSON.parse(departmentRaw).show, 'River Gala');
  await closeTopics(page);

  await namedPlan(page, 'audio', 'River Gala audio');
  await namedPlan(page, 'video', 'River Gala video');
  await namedPlan(page, 'lighting', 'River Gala lights');

  await page.goto(`${site.base}/av/?app=workspace`);
  await page.locator('.suite-app').waitFor();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('sbd:rail-open-panel', { cancelable: true, detail: { type: 'suite:issues' } })));
  await page.locator('.suite-issues').waitFor();
  await page.getByLabel('Standalone issue title').fill('Dock power missing');
  await page.getByRole('button', { name: 'Add issue', exact: true }).click();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('sbd.avSuite.issues.v1') || '{}').items?.[0]?.title === 'Dock power missing');

  await suiteTopic(page, 'Project');
  const showDownload = page.waitForEvent('download');
  await page.locator('dialog.topic-menu[open]').getByRole('button', { name: 'Export whole show', exact: true }).click();
  const showFile = await showDownload;
  assert.equal(showFile.suggestedFilename(), 'av-show.json');
  const showPath = join(downloadDir, 'av-show.json');
  await writeFile(showPath, await readFile(await showFile.path()));
  const bundle = JSON.parse(await readFile(showPath, 'utf8'));
  assert.equal(bundle.kind, 'avbydave.show');
  assert.equal(bundle.schemaVersion, 1);
  assert.equal(bundle.showName, 'River Gala');
  assert.equal(bundle.show.departments['show-ops'].show, 'River Gala');
  assert.equal(bundle.show.departments.audio.title, 'River Gala audio');
  assert.equal(bundle.show.departments.video.title, 'River Gala video');
  assert.equal(bundle.show.departments.lighting.meta.showName, 'River Gala lights');
  assert.equal(bundle.show.issues.items[0].title, 'Dock power missing');
  assert.equal(bundle.show.departments.calculator, undefined);
  await source.close();

  const clean = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const restorePage = await clean.newPage();
  restorePage.setDefaultTimeout(20000);
  restorePage.on('pageerror', error => errors.push(error.message));
  await restorePage.goto(`${site.base}/av/?app=show-ops`);
  await restorePage.locator('.suite-app[data-active-app="show-ops"]').waitFor();
  await restorePage.evaluate(() => {
    localStorage.setItem('sbd.showOps.document.v1', JSON.stringify({ schema: 'system-by-dave.show-ops.v1', show: 'Old hall', date: '', notes: '', rooms: [], crew: [], tasks: [], roomCheckSources: [], taskBoardSources: [], crewCallSources: [] }));
    localStorage.setItem('sbd.avLighting.v1', JSON.stringify({ schema: 'system-by-dave.av-lighting.v1', meta: { showName: 'Old lights', venue: '', lead: '' }, items: [] }));
    localStorage.setItem('av-theme-mode.v1', 'light');
  });
  await restorePage.reload();
  await restorePage.locator('.suite-app[data-active-app="show-ops"]').waitFor();

  await suiteTopic(restorePage, 'Project');
  await restorePage.locator('dialog.topic-menu[open]').getByRole('button', { name: 'Restore whole show', exact: true }).click();
  const dialog = restorePage.locator('dialog.suite-show-dialog[open]');
  await dialog.waitFor();
  await dialog.getByLabel('Whole-show file').setInputFiles(showPath);
  const preview = dialog.getByRole('region', { name: 'Restore preview' });
  await preview.waitFor();
  assert.match(await preview.textContent(), /River Gala/);
  assert.match(await preview.textContent(), /Show Ops/);
  assert.match(await preview.textContent(), /Audio/);
  assert.match(await preview.textContent(), /Video/);
  assert.match(await preview.textContent(), /Lighting/);
  assert.match(await preview.textContent(), /All issues/);
  assert.match(await preview.textContent(), /Saved data this restore will replace/);
  assert.match(await preview.textContent(), /Old hall/);
  assert.match(await preview.textContent(), /Old lights/);
  assert.equal(await restorePage.evaluate(() => JSON.parse(localStorage.getItem('sbd.showOps.document.v1')).show), 'Old hall', 'preview does not write storage');

  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await restorePage.evaluate(() => JSON.parse(localStorage.getItem('sbd.showOps.document.v1')).show), 'Old hall', 'cancel leaves storage untouched');

  await suiteTopic(restorePage, 'Project');
  await restorePage.locator('dialog.topic-menu[open]').getByRole('button', { name: 'Restore whole show', exact: true }).click();
  await dialog.waitFor();
  await dialog.getByLabel('Whole-show file').setInputFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{') });
  await dialog.getByRole('alert').waitFor();
  assert.match(await dialog.getByRole('alert').textContent(), /Nothing was changed/);
  assert.equal(await restorePage.evaluate(() => JSON.parse(localStorage.getItem('sbd.showOps.document.v1')).show), 'Old hall', 'invalid file leaves storage untouched');
  // A newer version, and a disk that fills up after the departments are written, change nothing either.
  const storageNow = () => restorePage.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
  const beforeFailures = await storageNow();
  await dialog.getByLabel('Whole-show file').setInputFiles({ name: 'newer.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...bundle, schemaVersion: 2 })) });
  await dialog.getByRole('alert').filter({ hasText: 'unsupported version' }).waitFor();
  assert.equal(await dialog.getByRole('button', { name: 'Confirm restore', exact: true }).isDisabled(), true);
  await dialog.getByLabel('Whole-show file').setInputFiles(showPath);
  await preview.waitFor();
  await restorePage.evaluate(() => {
    const write = Storage.prototype.setItem;
    let failed = false;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'sbd.avSuite.shows.v1' && !failed) { failed = true; throw new DOMException('Synthetic full storage', 'QuotaExceededError'); }
      return write.call(this, key, value);
    };
  });
  await dialog.getByRole('button', { name: 'Confirm restore', exact: true }).click();
  await dialog.getByRole('alert').filter({ hasText: 'Synthetic full storage' }).waitFor();
  assert.equal(await storageNow(), beforeFailures, 'a failed restore leaves every saved key as it was');
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();

  await suiteTopic(restorePage, 'Project');
  await restorePage.locator('dialog.topic-menu[open]').getByRole('button', { name: 'Restore whole show', exact: true }).click();
  await dialog.waitFor();
  await dialog.getByLabel('Whole-show file').setInputFiles(showPath);
  await preview.waitFor();
  await dialog.getByRole('button', { name: 'Confirm restore', exact: true }).click();
  await restorePage.locator('.suite-app').waitFor();
  await restorePage.reload();
  await restorePage.locator('.suite-app').waitFor();
  const restored = await restorePage.evaluate(keys => Object.fromEntries(Object.entries(keys).map(([name, key]) => [name, JSON.parse(localStorage.getItem(key) || 'null')])), KEYS);
  assert.equal(restored.showOps.show, 'River Gala');
  assert.equal(restored.audio.title, 'River Gala audio');
  assert.equal(restored.video.title, 'River Gala video');
  assert.equal(restored.lighting.meta.showName, 'River Gala lights');
  assert.equal(restored.issues.items[0].title, 'Dock power missing');
  assert.equal(await restorePage.evaluate(() => localStorage.getItem('av-theme-mode.v1')), 'light');

  await restorePage.goto(`${site.base}/av/?app=show-ops`);
  await restorePage.locator('.suite-app[data-active-app="show-ops"]').waitFor();
  await recallPanel(restorePage, 'Project');
  await restorePage.getByLabel('Show name', { exact: true }).fill('Department only');
  await savePack(restorePage);
  await restorePage.getByLabel('JSON backup', { exact: true }).setInputFiles(departmentPath);
  await restorePage.getByRole('button', { name: 'Replace current show', exact: true }).click();
  await savePack(restorePage);
  await restorePage.waitForFunction(() => JSON.parse(localStorage.getItem('sbd.showOps.document.v1') || '{}').show === 'River Gala');
  assert.equal(await restorePage.evaluate(() => JSON.parse(localStorage.getItem('sbd.avAudio.v1')).title), 'River Gala audio', 'department import does not rewrite other departments');

  await suiteTopic(restorePage, 'Project');
  await restorePage.locator('dialog.topic-menu[open]').getByRole('button', { name: 'Restore whole show', exact: true }).click();
  await dialog.waitFor();
  await dialog.getByLabel('Whole-show file').setInputFiles(departmentPath);
  await dialog.getByRole('alert').waitFor();
  assert.match(await dialog.getByRole('alert').textContent(), /Show Ops backup/);
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();

  assert.deepEqual(errors, []);
  await clean.close();
  console.log('PASS whole-show export restores every saved department; preview, cancel, invalid files and department import hold');
} finally {
  await browser.close();
  await site.close();
}
