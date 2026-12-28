#!/usr/bin/env node
// Linked example show: one action fills Show Ops, Audio and Video with the same
// fictional show inside /av/. Saved work is never replaced without confirmation.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { FAMILIES, serveFamilies } from './av-family-probe.mjs';
import { closeTopics, recallPanel, suiteTopic } from './av-menu-journey.mjs';

const SHOW = 'Northline Recital';
const VENUE = 'Cedar Hall';
const DATE = '2027-03-14';
const ACTION = 'Load example show';
const KEYS = {
  showOps: FAMILIES['show-ops'].key,
  audio: FAMILIES.audio.key,
  video: FAMILIES.video.key,
  shows: 'sbd.avSuite.shows.v1',
};

const SAVED = {
  showOps: { schema: 'system-by-dave.show-ops.v1', show: 'Saved hall', date: '2026-12-28', notes: 'Keep this work', rooms: [], crew: [], tasks: [], roomCheckSources: [], taskBoardSources: [], crewCallSources: [] },
  audio: { schema: 'system-by-dave.av-audio.v1', title: 'Saved hall audio', channels: [], speakers: [], imports: [] },
  video: {
    schema: 'system-by-dave.av-video.v1', id: 'saved-video', title: 'Saved hall video', meta: { venue: 'Saved room' },
    routes: [], modules: { patch: true, checks: true, backups: true, displays: true, cameras: true, playback: true },
    displays: [], shots: [], cues: [], imports: [], graphDevices: [], graphPositions: {},
  },
};

const site = await serveFamilies();
const channel = process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {};
const browser = await chromium.launch({ headless: true, ...channel, args: process.argv.includes('--no-sandbox') ? ['--no-sandbox'] : [] });
const artifacts = '/opt/cursor/artifacts';
await mkdir(artifacts, { recursive: true });

async function readShow(page) {
  return page.evaluate(keys => ({
    href: location.pathname,
    showOps: JSON.parse(localStorage.getItem(keys.showOps) || 'null'),
    audio: JSON.parse(localStorage.getItem(keys.audio) || 'null'),
    video: JSON.parse(localStorage.getItem(keys.video) || 'null'),
    registry: JSON.parse(localStorage.getItem(keys.shows) || 'null'),
  }), KEYS);
}

async function assertLinkedShow(page) {
  const saved = await readShow(page);
  assert.equal(saved.href, '/av/');
  assert.equal(saved.showOps.show, SHOW);
  assert.equal(saved.showOps.date, DATE);
  assert.match(saved.showOps.notes, new RegExp(VENUE));
  assert.equal(saved.audio.title, SHOW);
  assert.equal(saved.video.title, SHOW);
  assert.equal(saved.video.meta.venue, VENUE);
  assert.ok(saved.showOps.rooms.some(room => room.name === 'Main floor'));
  assert.ok(saved.audio.channels.some(row => row.source === 'Host mic'));
  assert.ok(saved.video.routes.some(route => route.source === 'Camera 1'));
  const active = saved.registry.shows.find(show => show.id === saved.registry.activeId);
  assert.equal(active.name, SHOW);
  assert.equal(active.show.departments['show-ops'].show, SHOW);
  assert.equal(active.show.departments.audio.title, SHOW);
  assert.equal(active.show.departments.video.title, SHOW);
}

async function assertDepartmentsOnScreen(page) {
  await page.goto(`${site.base}/av/?app=show-ops`);
  await page.locator('.suite-app[data-active-app="show-ops"]').waitFor();
  await recallPanel(page, 'Project');
  assert.equal(await page.getByLabel('Show name', { exact: true }).inputValue(), SHOW);
  assert.equal(await page.getByLabel('Show date', { exact: true }).inputValue(), DATE);
  await recallPanel(page, 'Rooms');
  await page.getByRole('button', { name: 'Remove Main floor', exact: true }).waitFor();

  await page.goto(`${site.base}/av/?app=audio`);
  await page.locator('.suite-app[data-active-app="audio"]').waitFor();
  await recallPanel(page, 'Project');
  assert.equal(await page.getByLabel('Plan title', { exact: true }).inputValue(), SHOW);
  await recallPanel(page, 'Inputs');
  await page.locator('.audio-row-title').filter({ hasText: 'Host mic' }).first().waitFor();

  await page.goto(`${site.base}/av/?app=video`);
  await page.locator('.suite-app[data-active-app="video"]').waitFor();
  await recallPanel(page, 'Project');
  assert.equal(await page.getByLabel('Plan name', { exact: true }).inputValue(), SHOW);
  assert.equal(await page.getByLabel('Venue', { exact: true }).inputValue(), VENUE);
  await recallPanel(page, 'Patch');
  await page.locator('.route-card').filter({ hasText: 'Camera 1' }).first().waitFor();
}

try {
  const empty = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await empty.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  await page.goto(`${site.base}/av/`);
  await page.locator('.suite-app').waitFor();
  assert.equal(new URL(page.url()).pathname, '/av/');
  const introAction = page.locator('.suite-intro').getByRole('button', { name: ACTION, exact: true });
  if (await introAction.count()) await introAction.click();
  else {
    await suiteTopic(page, 'Project');
    await page.locator('dialog.topic-menu[open]').getByRole('button', { name: ACTION, exact: true }).click();
  }
  await page.locator('.suite-app[data-active-app="show-ops"]').waitFor();
  assert.equal(new URL(page.url()).pathname, '/av/');
  await assertLinkedShow(page);
  await recallPanel(page, 'Project');
  assert.equal(await page.getByLabel('Show name', { exact: true }).inputValue(), SHOW);
  await page.screenshot({ path: `${artifacts}/q-022-example-show-loaded-1440.png`, fullPage: false });
  await assertDepartmentsOnScreen(page);
  await page.reload();
  await page.locator('.suite-app').waitFor();
  await assertLinkedShow(page);
  assert.equal(await page.getByLabel('Active show').locator('option:checked').textContent(), SHOW);

  await suiteTopic(page, 'Project');
  const whole = page.waitForEvent('download');
  await page.locator('dialog.topic-menu[open]').getByRole('button', { name: 'Export whole show', exact: true }).click();
  const file = await whole;
  assert.equal(file.suggestedFilename(), 'av-show.json');
  await closeTopics(page);
  assert.deepEqual(errors, []);
  await empty.close();

  const occupied = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await occupied.addInitScript(seed => {
    if (sessionStorage.getItem('probe-seeded')) return;
    sessionStorage.setItem('probe-seeded', '1');
    localStorage.setItem('sbd.showOps.document.v1', JSON.stringify(seed.showOps));
    localStorage.setItem('sbd.avAudio.v1', JSON.stringify(seed.audio));
    localStorage.setItem('sbd.avVideo.v1', JSON.stringify(seed.video));
    localStorage.setItem('sbd.avSuite.intro.v1', 'dismissed');
  }, SAVED);
  const savedPage = await occupied.newPage();
  savedPage.setDefaultTimeout(20000);
  const savedErrors = [];
  savedPage.on('pageerror', error => savedErrors.push(error.message));
  await savedPage.goto(`${site.base}/av/`);
  await savedPage.locator('.suite-app').waitFor();
  await suiteTopic(savedPage, 'Project');
  await savedPage.locator('dialog.topic-menu[open]').getByRole('button', { name: ACTION, exact: true }).click();
  const dialog = savedPage.locator('dialog.suite-show-dialog[open][data-example-show-dialog]');
  await dialog.waitFor();
  const preview = dialog.getByRole('region', { name: 'Example show preview' });
  await preview.waitFor();
  assert.match(await preview.textContent(), /Saved data this load will replace/);
  assert.match(await preview.textContent(), /Saved hall/);
  assert.match(await preview.textContent(), /Show Ops/);
  assert.match(await preview.textContent(), /Audio/);
  assert.match(await preview.textContent(), /Video/);
  assert.equal(await savedPage.evaluate(() => JSON.parse(localStorage.getItem('sbd.showOps.document.v1')).show), 'Saved hall', 'preview does not write storage');
  await savedPage.screenshot({ path: `${artifacts}/q-022-example-show-confirm-1440.png`, fullPage: false });

  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  const cancelled = await readShow(savedPage);
  assert.equal(cancelled.showOps.show, 'Saved hall');
  assert.equal(cancelled.showOps.notes, 'Keep this work');
  assert.equal(cancelled.audio.title, 'Saved hall audio');
  assert.equal(cancelled.video.title, 'Saved hall video');
  assert.equal(cancelled.video.meta.venue, 'Saved room');

  await suiteTopic(savedPage, 'Project');
  await savedPage.locator('dialog.topic-menu[open]').getByRole('button', { name: ACTION, exact: true }).click();
  await dialog.waitFor();
  await dialog.getByRole('button', { name: 'Confirm load', exact: true }).click();
  await savedPage.waitForFunction(() => JSON.parse(localStorage.getItem('sbd.showOps.document.v1') || '{}').show === 'Northline Recital');
  await savedPage.locator('.suite-app[data-active-app="show-ops"]').waitFor();
  await savedPage.reload();
  await savedPage.locator('.suite-app').waitFor();
  await assertLinkedShow(savedPage);
  await assertDepartmentsOnScreen(savedPage);
  assert.deepEqual(savedErrors, []);
  await occupied.close();

  console.log('PASS linked example show fills Show Ops, Audio and Video inside /av/; saved work needs confirmation');
} finally {
  await browser.close();
  await site.close();
}
