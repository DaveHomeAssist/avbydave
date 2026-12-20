// Every plan can say which Front Office job it belongs to (reconciliation C1).
// Linking stores only the job id in the plan and never writes to Front Office.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { FAMILIES, serveFamilies } from './av-family-probe.mjs';
import { closeTopics, savePack, suiteTopic } from './av-menu-journey.mjs';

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
  console.log('PASS job links: seven plans link, save, reload, survive a removed job and unlink; Front Office untouched');
} finally { await browser.close(); await site.close(); }
