import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { openBrowserFixture } from './av-family-probe.mjs';

test('print one page from an actual StagePlotter export, native Audio and legacy Input List', async t => {
  const { site, browser } = await openBrowserFixture(t);
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(12000);
  await page.goto(site.base + '/stage-plot.html?taskView=sampleBtn');
  page.on('dialog', dialog => dialog.accept());
  await page.locator('#sampleBtn').click();
  await page.goto(site.base + '/stage-plot.html?taskView=showName');
  await page.locator('#showName').fill('Community showcase');
  await page.locator('#showName').press('Tab');
  await page.goto(site.base + '/stage-plot.html?taskView=exportJsonBtn');
  const download = page.waitForEvent('download');
  await page.locator('#exportJsonBtn').click();
  const rawPlot = await readFile(await (await download).path());
  const plot = JSON.parse(rawPlot);
  assert.ok(plot.items.some(item => item.rotation !== 0));
  assert.equal(plot.schema, 'system-by-dave.stageplotter.v1');
  await page.goto(site.base + '/av/?app=show-ops&start=gig');
  const rider = page.getByRole('region', { name: 'One-page tech rider' });
  const button = rider.getByRole('button', { name: 'Preview printable rider' });
  const inputs = rider.getByLabel('Audio inputs JSON');
  const needs = rider.getByLabel('Production needs');
  assert.ok(await button.isDisabled());
  // An export written before the rename still loads.
  await rider.getByLabel('StagePlotter JSON').setInputFiles({ name: 'old-stage.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...plot, schema: 'system-by-dave.plotforge.v1' })) });
  await rider.locator('summary').filter({ hasText: 'plot items' }).waitFor();
  assert.equal(await rider.getByText('Choose a StagePlotter JSON export').count(), 0);
  await rider.getByLabel('StagePlotter JSON').setInputFiles({ name: 'stage.json', mimeType: 'application/json', buffer: rawPlot });
  const localSources = await page.evaluate(() => [localStorage.getItem('sbd.avAudio.v1'),localStorage.getItem('input-list.v1')]);
  function audioFile(data) {
    return { name: 'input.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) };
  }
  const native = { schema: 'system-by-dave.av-audio.v1', title: 'Community showcase', channels: [
    { id: 'a', origin: '', legacy: {}, channel: '1', source: 'Host', stagebox: 'Stage A', input: 'A01' },
    { id: 'b', origin: '', legacy: {}, channel: '2', source: 'Spare handheld', input: 'A02' },
  ], speakers: [], imports: [] };
  await inputs.setInputFiles(audioFile(native));
  await rider.locator('summary').filter({ hasText: '2 of 2 inputs' }).click();
  await rider.getByRole('checkbox', { name: /Spare handheld/ }).uncheck();
  await needs.fill('One wired mic at lectern. Supply a clean program feed.');
  await page.locator('#name').fill('Community showcase');
  await page.locator('#date').fill('2026-12-18');
  await rider.locator('summary').filter({ hasText: 'plot items' }).click();
  await rider.getByRole('checkbox', { name: 'Panel table' }).uncheck();
  async function preview() {
    const opened = page.waitForEvent('popup');
    await button.click();
    return opened;
  }
  const sheet = await preview();
  assert.ok(await sheet.getByRole('button', { name: 'Print rider' }).isEnabled());
  await sheet.emulateMedia({ media: 'print' });
  const body = await sheet.locator('body').innerText();
  for (const text of ['Community showcase', '2026-12-18', 'Stage A / A01', 'One wired mic', 'PA L']) assert.ok(body.includes(text), text);
  assert.doesNotMatch(body, /Spare handheld|Panel table/);
  const firstRotated = plot.items.find(item => item.rotation !== 0);
  assert.ok(await sheet.locator('svg rect[transform^="rotate(' + firstRotated.rotation + ' "]').count());
  const pdf = await sheet.pdf({ preferCSSPageSize: true });
  assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length, 1);
  if (process.env.AV_RIDER_SAMPLE_PDF) await sheet.pdf({ preferCSSPageSize: true, path: process.env.AV_RIDER_SAMPLE_PDF });
  await sheet.close();

  const legacy = { schema: 'input-list.v1', rows: [{ ch: 7, source: 'Keys DI', patch: 'A07' }] };
  await inputs.setInputFiles(audioFile(legacy));
  await rider.locator('summary').filter({ hasText: '1 of 1 inputs' }).waitFor();
  await inputs.setInputFiles(audioFile({ schema: 'unrelated', rows: [{ source: 'wrong' }] }));
  await rider.getByRole('alert').filter({ hasText: 'Choose an Audio plan' }).waitFor();
  const legacySheet = await preview();
  assert.match(await legacySheet.locator('tbody tr').innerText(), /7\s+Keys DI\s+A07/);
  await legacySheet.close();
  await needs.fill(Array.from({ length: 90 }, (_, i) => 'Line ' + (i + 1)).join('\n'));
  const overflow = await preview();
  assert.ok(await overflow.getByRole('button', { name: 'Print rider' }).isDisabled());
  assert.match(await overflow.locator('aside').innerText(), /exceeds one page/);
  await overflow.close();
  assert.deepEqual(await page.evaluate(() => [localStorage.getItem('sbd.avAudio.v1'),localStorage.getItem('input-list.v1')]), localSources);
});

test('use the Audio plan saved in this browser without changing it', async t => {
  const { site, browser } = await openBrowserFixture(t);
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(12000);
  await page.goto(site.base + '/av/?app=show-ops&start=gig');
  const rider = page.getByRole('region', { name: 'One-page tech rider' });
  const saved = rider.getByRole('button', { name: 'Use saved Audio plan' });
  await saved.click();
  await rider.getByRole('alert').filter({ hasText: 'No Audio plan is saved in this browser' }).waitFor();
  const raw = JSON.stringify({ schema: 'system-by-dave.av-audio.v1', title: 'House plan', channels: [
    { id: 'a', origin: '', legacy: {}, channel: '1', source: 'Lectern', stagebox: 'Stage A', input: 'A01' },
    { id: 'b', origin: '', legacy: {}, channel: '2', source: 'Handheld', input: 'A02' },
  ], speakers: [], imports: [] });
  await page.evaluate(value => localStorage.setItem('sbd.avAudio.v1', value), raw);
  await saved.click();
  await rider.locator('summary').filter({ hasText: '2 of 2 inputs · Saved Audio plan' }).click();
  await rider.getByRole('checkbox', { name: /Lectern/ }).waitFor();
  await page.evaluate(() => localStorage.setItem('sbd.avAudio.v1', '{broken'));
  await saved.click();
  await rider.getByRole('alert').filter({ hasText: 'saved Audio plan is unreadable' }).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('sbd.avAudio.v1')), '{broken');
});

test('use the plot StagePlotter saved in this browser without a file and without changing it', async t => {
  const { site, browser } = await openBrowserFixture(t);
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(12000);
  page.on('dialog', dialog => dialog.accept());
  const savedPlot = () => page.evaluate(() => localStorage.getItem('stage-plot.v1'));
  const riderUrl = site.base + '/av/?app=show-ops&start=gig';
  const rider = page.getByRole('region', { name: 'One-page tech rider' });
  const use = rider.getByRole('button', { name: 'Use saved stage plot' });
  const summary = rider.locator('summary').filter({ hasText: 'plot items' });

  await page.goto(riderUrl);
  await use.click();
  await rider.getByRole('alert').filter({ hasText: 'No stage plot is saved in this browser' }).waitFor();
  assert.equal(await summary.count(), 0);

  // The plot comes from StagePlotter itself, so its real saved shape is what is read.
  await page.goto(site.base + '/stage-plot.html?taskView=sampleBtn');
  await page.locator('#sampleBtn').click();
  await page.goto(site.base + '/stage-plot.html?taskView=showName');
  await page.locator('#showName').fill('Community showcase');
  await page.locator('#showName').press('Tab');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('stage-plot.v1') || '{}').meta?.showName === 'Community showcase');
  const made = await savedPlot();
  const { items } = JSON.parse(made);

  await page.goto(riderUrl);
  await use.click();
  await summary.filter({ hasText: items.length + ' of ' + items.length + ' plot items · Community showcase · Saved stage plot' }).click();
  await rider.getByRole('checkbox', { name: 'Panel table' }).uncheck();
  await rider.getByLabel('Audio inputs JSON').setInputFiles({ name: 'input.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ schema: 'input-list.v1', rows: [{ ch: 1, source: 'Lectern', patch: 'A01' }] })) });
  await rider.locator('summary').filter({ hasText: '1 of 1 inputs' }).waitFor();
  await rider.getByLabel('Production needs').fill('One wired mic.');
  await page.locator('#name').fill('Community showcase');
  const opened = page.waitForEvent('popup');
  await rider.getByRole('button', { name: 'Preview printable rider' }).click();
  const sheet = await opened;
  const body = await sheet.locator('body').innerText();
  for (const item of items) assert.equal(body.includes(item.label), item.label !== 'Panel table', item.label);
  await sheet.close();
  assert.equal(await savedPlot(), made, 'the saved plot is unchanged');

  // A bad saved plot says so and leaves the plot already in the rider alone.
  for (const [value, text] of [
    [JSON.stringify({ ...JSON.parse(made), items: [] }), 'saved stage plot is empty'],
    ['{broken', 'saved stage plot is unreadable'],
    [JSON.stringify({ schema: 'unrelated', items }), 'saved stage plot is unreadable'],
  ]) {
    await page.evaluate(raw => localStorage.setItem('stage-plot.v1', raw), value);
    await use.click();
    await rider.getByRole('alert').filter({ hasText: text }).waitFor();
    assert.equal(await summary.count(), 1);
    assert.equal(await savedPlot(), value);
  }
});
