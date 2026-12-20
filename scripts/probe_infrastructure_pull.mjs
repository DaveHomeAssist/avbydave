// Infrastructure pulls cable and network rows from the saved Video, Audio and Lighting plans (reconciliation C4).
// It previews first, writes only its own working plan, and marks a row whose source is gone.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serveFamilies } from './av-family-probe.mjs';
import { recallPanel, savePack } from './av-menu-journey.mjs';

const KEYS = { infra: 'sbd.infrastructure.v1', video: 'sbd.avVideo.v1', audio: 'sbd.avAudio.v1', lighting: 'sbd.avLighting.v1' };
const video = routes => JSON.stringify({ schema: 'system-by-dave.av-video.v1', routes });
const routes = [{ id: 'r1', route: 'PGM', source: 'Switcher', destination: 'Projector', connector: '3G SDI' }, { id: 'r2', route: '', source: 'Cam 1', destination: 'Switcher', connector: '' }];
const lighting = JSON.stringify({ schema: 'system-by-dave.av-lighting.v1', items: [{ id: 'a', universe: '1' }, { id: 'b', universe: '2' }] });

const site = await serveFamilies();
const channel = process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {};
const browser = await chromium.launch({ headless: true, ...channel, args: ['--no-sandbox'] });
try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const open = async () => { await page.goto(`${site.base}/av/?app=infrastructure`); await page.locator('.suite-app[data-active-app="infrastructure"]').waitFor(); };
    const saved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key) || 'null'), KEYS.infra);
    const project = page.locator('.infra-pull');
    const preview = project.locator('#pullPreview');

    await open();
    await recallPanel(page, 'Project');
    await project.getByRole('button', { name: 'Pull from saved plans', exact: true }).click();
    assert.match(await preview.textContent(), /Video: no saved plan in this browser\..*Audio: no saved plan.*Lighting: no saved plan.*Nothing to change\./s);
    assert.equal(await preview.getByRole('button', { name: 'Apply pull', exact: true }).isDisabled(), true);

    await page.evaluate(([k, v, l]) => { localStorage.setItem(k.video, v); localStorage.setItem(k.audio, '{unreadable'); localStorage.setItem(k.lighting, l); }, [KEYS, video(routes), lighting]);
    const sources = await page.evaluate(k => [k.video, k.audio, k.lighting].map(key => localStorage.getItem(key)), KEYS);
    await project.getByRole('button', { name: 'Pull from saved plans', exact: true }).click();
    await preview.getByText('Video: 2 new · 0 updated · 0 source removed · 0 unchanged.').waitFor();
    assert.match(await preview.textContent(), /Audio: saved plan could not be read, so it was skipped\./);
    assert.match(await preview.textContent(), /Lighting: 2 new/);
    await preview.getByRole('button', { name: 'Cancel', exact: true }).click();
    assert.equal(await saved(), null, 'cancel writes nothing');

    await project.getByRole('button', { name: 'Pull from saved plans', exact: true }).click();
    await preview.getByRole('button', { name: 'Apply pull', exact: true }).click();
    assert.equal(await saved(), null, 'applying stays unsaved until Save');
    await savePack(page);
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) || '{}').records?.length === 4, KEYS.infra);
    const first = await saved();
    assert.deepEqual(first.records.map(row => [row.type, row.name, row.pulled.pack]), [['cable', 'PGM · 3G SDI', 'video'], ['cable', 'Cam 1 → Switcher', 'video'], ['network', 'Lighting universe 1 · 1 fixture', 'lighting'], ['network', 'Lighting universe 2 · 1 fixture', 'lighting']]);

    // A route leaves Video: the pulled row stays and is reported.
    await page.evaluate(([key, raw]) => localStorage.setItem(key, raw), [KEYS.video, video([routes[0]])]);
    await recallPanel(page, 'Project');
    await project.getByRole('button', { name: 'Pull from saved plans', exact: true }).click();
    await preview.getByText('Video: 0 new · 0 updated · 1 source removed · 1 unchanged.').waitFor();
    await preview.getByRole('button', { name: 'Apply pull', exact: true }).click();
    await savePack(page);
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) || '{}').records?.[1]?.pulled?.removed === true, KEYS.infra);
    assert.equal((await saved()).records.length, 4);
    await recallPanel(page, 'Issues');
    await page.getByRole('region', { name: 'Issue queue' }).getByText('Source removed from Video').waitFor();

    assert.deepEqual(await page.evaluate(k => [k.audio, k.lighting].map(key => localStorage.getItem(key)), KEYS), sources.slice(1), 'the source plans are read only');
    assert.equal(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), true, 'the page itself does not scroll');
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`PASS infrastructure pull at ${viewport.width}x${viewport.height}`);
  }
} finally { await browser.close(); await site.close(); }
