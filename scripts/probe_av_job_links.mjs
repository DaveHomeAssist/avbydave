// Every plan can say which Front Office job it belongs to (reconciliation C1).
// Linking stores only the job id in the plan and never writes to Front Office.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { FAMILIES, serveFamilies } from './av-family-probe.mjs';
import { closeTopics, recallPanel, savePack, shellMode, suiteTopic } from './av-menu-journey.mjs';

const FRONT_OFFICE = 'sbd.frontOffice.document.v1';
const JOB_PREF = 'sbd.avSuite.job.v1';
const jobs = { version: 1, clients: [{ id: 'c1', name: 'Acme', contact: '', notes: '' }], venues: [{ id: 'v1', name: 'Grand Hall', location: 'Philadelphia', notes: '' }], jobs: [{ id: 'j1', name: 'Spring Gala', clientId: 'c1', venueId: 'v1', stage: 'Advance', nextAction: '', updates: [] }] };
const LINKED = ['video', 'audio', 'lighting', 'infrastructure', 'shop', 'show-control', 'show-ops'];
const site = await serveFamilies();
const channel = process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {};
const browser = await chromium.launch({ headless: true, ...channel, args: ['--no-sandbox'] });
try {
  for (const pack of LINKED) {
    const family = FAMILIES[pack];
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    const read = key => page.evaluate(k => localStorage.getItem(k), key);
    const open = async () => { await page.goto(`${site.base}/av/?app=${pack}`); await page.locator(`.suite-app[data-active-app="${pack}"]`).waitFor(); };
    const menu = page.locator('dialog.topic-menu[open]');
    const line = () => menu.locator('[data-job-link]').textContent();

    await open();
    await page.evaluate(({ key, doc }) => localStorage.setItem(key, JSON.stringify(doc)), { key: FRONT_OFFICE, doc: jobs });
    const frontOffice = await read(FRONT_OFFICE);
    await open();
    await suiteTopic(page, 'Job');
    assert.match(await line(), /is not linked to a job/);
    assert.equal(await menu.getByRole('button', { name: 'Link to active job', exact: true }).isDisabled(), true, 'no link without an active job');
    await menu.getByLabel('Active job', { exact: true }).selectOption('j1');
    assert.equal(await read(JOB_PREF), 'j1');
    assert.equal(await read(family.key), null, 'choosing a job saves no plan');
    await menu.getByRole('button', { name: 'Link to active job', exact: true }).click();
    assert.match(await line(), /linked to Spring Gala · Grand Hall/);
    await closeTopics(page);
    assert.equal(await read(family.key), null, 'linking stays unsaved until Save');
    assert.match(await page.locator('.suite-plan').textContent(), /^Spring Gala · Unsaved/, `${pack} fills an unnamed plan from the job`);
    await savePack(page);
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) || '{}').jobId === 'j1', family.key);
    assert.equal(await read(FRONT_OFFICE), frontOffice, 'linking never writes to Front Office');

    await open();
    await suiteTopic(page, 'Job');
    assert.match(await line(), /linked to Spring Gala · Grand Hall/, `${pack} link survives reload`);
    await closeTopics(page);

    // The job is deleted in Front Office: the plan still opens and says so.
    await page.evaluate(key => localStorage.setItem(key, JSON.stringify({ version: 1, clients: [], venues: [], jobs: [] })), FRONT_OFFICE);
    await open();
    await suiteTopic(page, 'Job');
    assert.match(await line(), /Linked job was removed/);
    await menu.getByRole('button', { name: 'Unlink', exact: true }).click();
    assert.match(await line(), /is not linked to a job/);
    await closeTopics(page);
    await savePack(page);
    await page.waitForFunction(key => !('jobId' in JSON.parse(localStorage.getItem(key) || '{"jobId":1}')), family.key);
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`PASS job link ${pack}`);
  }
  // Applications without a plan say so and offer no link.
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(`${site.base}/av/?app=front-office`);
  await page.locator('.suite-app[data-active-app="front-office"]').waitFor();
  await suiteTopic(page, 'Job');
  assert.match(await page.locator('dialog.topic-menu[open] [data-job-link]').textContent(), /keeps no plan to link/);
  assert.match(await page.locator('dialog.topic-menu[open]').textContent(), /No saved jobs yet/);
  // The paths below were first checked by hand on 2026-12-20 (docs/job-links.md): a plan that already
  // has a name, two jobs, a linked backup restored in another browser, narrower windows and offline.
  const twoJobs = { ...jobs, venues: [...jobs.venues, { id: 'v2', name: 'River Room', location: 'Camden', notes: '' }], jobs: [...jobs.jobs, { id: 'j2', name: 'Fall Summit', clientId: 'c1', venueId: 'v2', stage: 'Advance', nextAction: '', updates: [] }] };
  const button = (scope, name) => scope.getByRole('button', { name, exact: true });
  const backupFile = raw => ({ name: 'linked-backup.json', mimeType: 'application/json', buffer: Buffer.from(raw) });
  // Each application's own restore control, found by its label so the check follows what the operator sees.
  const picked = async (page, raw, confirm) => { const dialog = page.locator('dialog[open]').last(); await dialog.locator('input[type=file]').setInputFiles(backupFile(raw)); await button(dialog, confirm).click(); };
  const RESTORE = {
    video: async (page, raw) => { await page.locator('input[type=file][hidden]').first().setInputFiles(backupFile(raw)); await button(page, 'Replace with backup').click(); },
    audio: async (page, raw) => { await page.getByLabel('Choose JSON').setInputFiles(backupFile(raw)); await button(page, 'Confirm import').click(); },
    'show-control': async (page, raw) => { if (await button(page, 'Project controls').isVisible()) await button(page, 'Project controls').click(); await button(page, 'Restore backup').click(); await page.getByLabel('Backup JSON').setInputFiles(backupFile(raw)); await button(page, 'Restore this backup').click(); },
    'show-ops': async (page, raw) => { await page.getByLabel('JSON backup', { exact: true }).setInputFiles(backupFile(raw)); await button(page, 'Replace current show').click(); },
    shop: async (page, raw) => { await button(page, 'Restore backup').click(); await picked(page, raw, 'Add previewed rows'); },
    infrastructure: async (page, raw) => { await button(page, 'Restore backup').click(); await picked(page, raw, 'Apply preview'); },
    lighting: async (page, raw) => { await button(page, 'Restore backup').click(); await picked(page, raw, 'Apply preview'); },
  };
  // One disposable browser profile per case. `doc` is the saved Front Office document, or null for none.
  async function session(pack, [width, height], doc, run) {
    const family = FAMILIES[pack];
    const context = await browser.newContext({ viewport: { width, height }, acceptDownloads: true });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    const read = key => page.evaluate(k => localStorage.getItem(k), key);
    const open = async () => { await page.goto(`${site.base}/av/?app=${pack}`); await page.locator(`.suite-app[data-active-app="${pack}"]`).waitFor(); };
    const menu = page.locator('dialog.topic-menu[open]');
    const line = () => menu.locator('[data-job-link]').textContent();
    const link = () => button(menu, 'Link to active job');
    const pick = id => menu.getByLabel('Active job', { exact: true }).selectOption(id);
    const savedJob = id => page.waitForFunction(({ key, id }) => JSON.parse(localStorage.getItem(key) || '{}').jobId === id, { key: family.key, id });
    try {
      await open();
      if (doc) { await page.evaluate(({ key, doc }) => localStorage.setItem(key, JSON.stringify(doc)), { key: FRONT_OFFICE, doc }); await open(); }
      const frontOffice = await read(FRONT_OFFICE);
      const result = await run({ family, context, page, read, open, menu, line, link, pick, savedJob });
      assert.equal(await read(FRONT_OFFICE), frontOffice, `${pack} never writes to Front Office`);
      assert.deepEqual(errors, []);
      return result;
    } finally { await context.setOffline(false); await context.close(); }
  }
  for (const pack of LINKED) {
    // A plan the operator already named keeps that name; the job's name is not copied in. The exported
    // file carries the link.
    const name = `Named ${pack} plan`;
    const backup = await session(pack, [1440, 900], jobs, async ({ family, page, read, open, menu, line, link, pick, savedJob }) => {
      await recallPanel(page, family.document);
      await page.getByLabel(family.field, { exact: true }).fill(name);
      await suiteTopic(page, 'Job');
      await pick('j1'); await link().click();
      assert.match(await line(), /linked to Spring Gala · Grand Hall/);
      await closeTopics(page);
      assert.ok((await page.locator('.suite-plan').textContent()).trim().startsWith(name), `${pack} keeps a chosen plan name when linked`);
      await savePack(page); await savedJob('j1');
      const raw = await read(family.key);
      assert.ok(raw.includes(name) && !raw.includes('Spring Gala'), `${pack} saves the chosen name, not the job's`);
      await open();
      assert.ok((await page.locator('.suite-plan').textContent()).trim().startsWith(name), `${pack} name survives reload`);
      await suiteTopic(page, 'Project');
      const download = page.waitForEvent('download');
      await button(page.locator('dialog.topic-menu[open]'), `Export ${family.label}`).click();
      const exported = await readFile(await (await download).path(), 'utf8');
      assert.equal(JSON.parse(exported).jobId, 'j1', `${pack} export carries the link`);
      return exported;
    });

    // Two jobs: the active job is only a preference. Changing it never relinks a plan; Link does.
    // A relinked plan keeps its name until the operator takes the offer to rename it (Q-013).
    await session(pack, [1440, 900], twoJobs, async ({ family, page, read, open, menu, line, link, pick, savedJob }) => {
      await suiteTopic(page, 'Job');
      await pick('j1'); await link().click();
      assert.equal(await link().isDisabled(), true, 'no relink to the job already linked');
      await closeTopics(page); await savePack(page); await savedJob('j1');
      await suiteTopic(page, 'Job'); await pick('j2');
      assert.equal(await read(JOB_PREF), 'j2');
      assert.match(await line(), /linked to Spring Gala · Grand Hall/, `${pack} stays linked when the active job changes`);
      assert.equal(JSON.parse(await read(family.key)).jobId, 'j1', 'changing the active job saves nothing');
      await open(); await suiteTopic(page, 'Job');
      assert.equal(await menu.getByLabel('Active job', { exact: true }).inputValue(), 'j2', 'active job survives reload');
      assert.match(await line(), /linked to Spring Gala · Grand Hall/);
      await link().click();
      assert.match(await line(), /linked to Fall Summit · River Room/);
      const planName = async () => (await page.locator('.suite-plan').textContent()).trim();
      assert.match(await planName(), /^Spring Gala/, `${pack} relink alone never renames the plan`);
      await button(menu, 'Rename plan to Fall Summit').click();
      assert.match(await planName(), /^Fall Summit · Unsaved/, `${pack} takes the second job's name when asked`);
      assert.equal(await menu.locator('[data-job-rename]').count(), 0, 'no rename offer once the names match');
      await closeTopics(page); await savePack(page); await savedJob('j2');
      assert.ok(!(await read(family.key)).includes('Spring Gala'), `${pack} saves the new name`);
      await suiteTopic(page, 'Job'); await pick('');
      assert.equal(await read(JOB_PREF), null);
      assert.equal(await link().isDisabled(), true, 'no link without an active job');
      assert.match(await line(), /linked to Fall Summit · River Room/, `${pack} stays linked with no active job`);
    });

    // A linked backup restored in another browser keeps its link: with the job there, without it, and on a phone.
    for (const [size, doc] of [[[1440, 900], jobs], [[1440, 900], null], [[375, 812], jobs]]) {
      await session(pack, size, doc, async ({ family, page, read, open, line, savedJob }) => {
        const state = doc ? /linked to Spring Gala · Grand Hall/ : /Linked job was removed/;
        await recallPanel(page, family.document);
        await RESTORE[pack](page, backup);
        await closeTopics(page);
        await page.waitForFunction(text => document.querySelector('.suite-plan')?.textContent.includes(text), name);
        assert.equal(await read(family.key), null, `${pack} restore stays unsaved until Save`);
        await suiteTopic(page, 'Job');
        assert.match(await line(), state, `${pack} restored link at ${size[0]}`);
        await closeTopics(page); await savePack(page); await savedJob('j1');
        assert.deepEqual(JSON.parse(await read(family.key)), JSON.parse(backup), `${pack} saves the backup as restored`);
        await open(); await suiteTopic(page, 'Job');
        assert.match(await line(), state);
      });
    }

    // The same link, save, reload and unlink on a phone and a tablet window: the control stays on screen and
    // at least 44px tall, and the page never scrolls.
    for (const [width, height, mode] of [[375, 812, 'phone'], [680, 700, 'phone'], [900, 700, 'tablet']]) {
      await session(pack, [width, height], jobs, async ({ family, page, open, menu, line, link, pick, savedJob }) => {
        assert.equal(await shellMode(page), mode);
        await suiteTopic(page, 'Job'); await pick('j1');
        const box = await link().boundingBox();
        assert.ok(box && box.x >= 0 && box.x + box.width <= width + 1 && box.y >= 0 && box.y + box.height <= height + 1 && box.height >= 43.5, `${pack}/${width}: Link is reachable ${JSON.stringify(box)}`);
        await link().click();
        assert.match(await line(), /linked to Spring Gala · Grand Hall/);
        const fit = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, h: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight }));
        assert.ok(fit.w <= fit.cw && fit.h <= fit.ch, `${pack}/${width}: ${JSON.stringify(fit)}`);
        await closeTopics(page); await savePack(page); await savedJob('j1');
        await open(); await suiteTopic(page, 'Job');
        assert.match(await line(), /linked to Spring Gala · Grand Hall/);
        await button(menu, 'Unlink').click();
        await closeTopics(page); await savePack(page);
        await page.waitForFunction(key => !('jobId' in JSON.parse(localStorage.getItem(key) || '{"jobId":1}')), family.key);
      });
    }

    // Offline, after the console has cached itself: link, save and reload all work, since a link is browser data only.
    await session(pack, [1440, 900], jobs, async ({ context, page, menu, line, link, pick, savedJob }) => {
      const app = page.locator(`.suite-app[data-active-app="${pack}"]`);
      await page.waitForFunction(() => document.documentElement.dataset.workspaceOffline === 'ready', null, { timeout: 60000 });
      await context.setOffline(true);
      assert.equal((await page.reload()).fromServiceWorker(), true, `${pack} reopens offline from the service worker`);
      await app.waitFor();
      await suiteTopic(page, 'Job'); await pick('j1'); await link().click();
      await closeTopics(page); await savePack(page); await savedJob('j1');
      await page.reload(); await app.waitFor();
      await suiteTopic(page, 'Job');
      assert.match(await line(), /linked to Spring Gala · Grand Hall/, `${pack} offline link survives an offline reload`);
    });
    console.log(`PASS job link paths ${pack}: named plan, two jobs, linked backup restore, phone and tablet windows, offline`);
  }
  console.log('PASS job links: seven plans link, save, reload, survive a removed job and unlink; named plans, two jobs, linked backups, narrow windows and offline; Front Office untouched');
} finally { await browser.close(); await site.close(); }
