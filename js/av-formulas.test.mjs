import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { loadAmps, throwDistance, throwRatio, imageWidth, ledWallLayout, ledViewingRule, acuityMaxPitchMm, closestAcceptableMaxPitchMm, pixelBlendDistanceM } from './av-formulas.mjs';
import { readFileSync } from 'node:fs';
import { distribution } from '../field-kit/power-lighting/calculations.mjs';
import { pitchChoice } from '../field-kit/viewing/geometry.mjs';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
test('load current is watts over volts times power factor', () => {
  close(loadAmps(3000, 120, 0.9), 27.77777777777778);
  close(loadAmps(3600, 208, 0.95), 18.218623481781375);
  close(loadAmps(1800, 120, 1), 15);
});
test('Field Kit distribution takes its leg currents from the core', () => {
  const single = distribution({ mode: 'single', volts: 120, factor: 0.9, branches: [3000], balancedWatts: 0, reserve: 20 });
  close(single.currents[0], loadAmps(3000, 120, 0.9));
  const wye = distribution({ mode: 'wye', volts: 208, factor: 0.95, branches: [1200, 800, 400], balancedWatts: 3000, reserve: 20 });
  [1200, 800, 400].forEach((watts, leg) => close(wye.currents[leg], loadAmps(watts + 1000, 208 / Math.sqrt(3), 0.95)));
});
test('throw distance, ratio and image width are consistent', () => {
  close(throwDistance(16, 1.5), 24);
  close(throwRatio(26, 16), 1.625);
  close(imageWidth(26, 1.5), 17.333333333333332);
  close(imageWidth(throwDistance(20, 1.2), 1.2), 20);
});
test('Throwline throw bands agree with the core on fixed cases', () => {
  const throwline = createRequire(import.meta.url)('../ProjectorThrow/throwline-scene-state.js');
  for (const [min, max, basis] of [[0.978, 1.32, 20], [1.3, 1.89, 16], [0.38, 0.38, 12], [2.41, 3.2, 30], [1.11, 1.7, 22.5], [5.1, 8.6, 40]]) {
    const [{ band }] = throwline.lensComparison({ lens: { fitted: { model: 'Probe', chipClass: '', min, max }, candidates: [] } }, { basis });
    close(band.wide, throwDistance(basis, min));
    close(band.tele, throwDistance(basis, max));
    close(throwRatio(band.wide, basis), min);
  }
});
const cabinet = { pitchMm: 2.9, cabinetWidthMm: 500, cabinetHeightMm: 500, cabinetPixelsWide: 172, cabinetPixelsHigh: 172, cabinetsWide: 8, cabinetsHigh: 5 };
test('LED walls are built from whole cabinets', () => {
  assert.deepEqual(pick(ledWallLayout({ ...cabinet, mode: 'layout' })), [8, 5, 1376, 860, 4000, 2500]);
  assert.deepEqual(pick(ledWallLayout({ ...cabinet, mode: 'targetSize', targetWidthFt: 21.5, targetHeightFt: 11.2 })), [14, 7, 2408, 1204, 7000, 3500]);
  assert.deepEqual(pick(ledWallLayout({ ...cabinet, mode: 'targetRaster', targetWidthPx: 3840, targetHeightPx: 1080 })), [23, 7, 3956, 1204, 11500, 3500]);
  assert.deepEqual(pick(ledWallLayout({ ...cabinet, mode: 'layout', cabinetHeightMm: 1000, cabinetPixelsHigh: 344, rotated: true, cabinetsWide: 6, cabinetsHigh: 4 })), [6, 4, 2064, 688, 6000, 2000]);
  assert.deepEqual(pick(ledWallLayout({ ...cabinet, mode: 'layout', pitchMm: 3.9, cabinetPixelsWide: null, cabinetPixelsHigh: null, cabinetsWide: 10, cabinetsHigh: 6 })), [10, 6, 1280, 768, 5000, 3000]);
  assert.deepEqual(pick(ledWallLayout({ ...cabinet, mode: 'targetSize', targetWidthFt: 16.404199475, targetHeightFt: 8.2020997375 })), [10, 5, 1720, 860, 5000, 2500], 'an exact fit does not round up');
  assert.equal(ledWallLayout({ ...cabinet, mode: 'nonsense' }).mode, 'layout');
  assert.equal(ledWallLayout({ ...cabinet, cabinetPixelsHigh: null }).rasterGiven, false, 'a raster given on one axis only is derived from the pitch');
});
function pick(wall) { return [wall.cabinetsWide, wall.cabinetsHigh, wall.wallWidthPx, wall.wallHeightPx, wall.wallWidthMm, wall.wallHeightMm]; }
test('the two LED viewing rules stay separate and Field Kit uses the acuity rule', () => {
  assert.deepEqual(ledViewingRule(2.9), { minimumM: 2.9, optimalM: 2.9 * 3 });
  close(acuityMaxPitchMm(10), 2.9086678301337985);
  for (const distance of [3, 6, 10, 18, 40]) close(pitchChoice(distance, [1.5, 2.6, 2.9, 3.9, 5.9], 'balanced', 'none').maxPitch, acuityMaxPitchMm(distance));
});

// LED viewing distance: two questions, shared words (docs/av-formulas.md). These pin the numbers the
// tools show today, the published figures they come from, and the one place the two tools disagree.
const catalogPitches = [...new Set(JSON.parse(readFileSync(new URL('../data/led-cabinet-catalog.v1.json', import.meta.url), 'utf8')).records.map(record => record.cabinet.pitchMm))].sort((a, b) => a - b);
// What the LED Wall Calculator reports for a closest viewer, from the same rule its page uses.
const calculatorStatus = (pitchMm, closestM) => { const { minimumM, optimalM } = ledViewingRule(pitchMm); return closestM < minimumM ? 'Inside closest acceptable' : closestM < optimalM ? 'Pixels may be visible' : 'Pixels blend'; };

test('pixel blend distance matches the published visual acuity chart', () => {
  // Planar, Understanding Viewing Distance (9/2021): pitch × 3438, chart shown to 0.01 m.
  for (const [pitch, metres] of [[1, 3.44], [2.5, 8.60], [6, 20.63], [10, 34.38]]) assert.ok(Math.abs(pixelBlendDistanceM(pitch) - metres) <= 0.0051, `P${pitch}: ${pixelBlendDistanceM(pitch)} m`);
  close(pixelBlendDistanceM(2.5), 8.595);
  for (const pitch of [1.5, 2.6, 2.9, 3.9, 5.9]) close(acuityMaxPitchMm(pixelBlendDistanceM(pitch)), pitch);
});

test('closest acceptable is 1 m per mm and always nearer than either blend figure', () => {
  for (const pitch of catalogPitches) {
    const { minimumM, optimalM } = ledViewingRule(pitch);
    close(minimumM, pitch);
    close(closestAcceptableMaxPitchMm(minimumM), pitch);
    assert.ok(minimumM < optimalM && optimalM < pixelBlendDistanceM(pitch), `P${pitch} ordering`);
  }
});

test('the 10x rule the calculator shows is a shorthand for the acuity distance, not a second criterion', () => {
  // 10 ft per mm is 3.048 m per mm; the calculator uses 3. Both sit under the exact 3.438 by a fixed share.
  close(ledViewingRule(1).optimalM, 3);
  assert.ok(Math.abs(1 - 3.048 / pixelBlendDistanceM(1)) < 0.12);
  assert.ok(Math.abs((1 - 3 / pixelBlendDistanceM(1)) - 0.1274) < 0.0001, 'the calculator reads 12.7% nearer than the acuity distance');
});

test('Field Kit is never looser than the calculator, and the known gap between them is pinned', () => {
  for (const distance of [3, 5, 8, 10, 15, 25]) {
    for (const pitch of pitchChoice(distance, catalogPitches, 'economy', 'none').usable) assert.equal(calculatorStatus(pitch, distance), 'Pixels blend', `P${pitch} at ${distance} m`);
  }
  // The gap: between distance ÷ 3.438 and distance ÷ 3 the calculator says blend and Field Kit leaves the pitch out.
  assert.equal(calculatorStatus(2.6, 8), 'Pixels blend');
  assert.equal(pitchChoice(8, [2.6], 'economy', 'none').pick, null);
  close(acuityMaxPitchMm(8), 2.326934264107039);
  // Boundaries of each status, on the exact metre.
  assert.equal(calculatorStatus(2.9, 2.89), 'Inside closest acceptable');
  assert.equal(calculatorStatus(2.9, 2.9), 'Pixels may be visible');
  assert.equal(calculatorStatus(2.9, 8.69), 'Pixels may be visible');
  assert.equal(calculatorStatus(2.9, 8.7), 'Pixels blend');
});

test('a close front row gets the 1 m per mm floor as guidance, never a wider shortlist', () => {
  const close5 = pitchChoice(5, catalogPitches, 'balanced', 'none');
  assert.equal(close5.pick, null);
  assert.deepEqual(close5.usable, []);
  close(close5.floorPitch, 5);
  close(close5.maxPitch, acuityMaxPitchMm(5));
  assert.deepEqual(['economy', 'balanced', 'detail'].map(budget => pitchChoice(10, catalogPitches, budget, 'none').pick), [2.84, 2.604, 1.953]);
});

test('both tools use the shared terms and drop the old labels', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const calculator = read('./av-calculator.js') + read('../led-wall-calculator.html');
  const fieldKit = read('../field-kit/viewing/viewing.mjs') + read('../field-kit/viewing/index.html');
  for (const old of ['At or beyond optimal', 'Between minimum and optimal', 'Inside minimum', "'Optimal'", 'optimal rule-of-thumb', 'Viewing Range']) assert.equal(calculator.includes(old), false, `calculator still says ${old}`);
  for (const old of ['Acuity limit', 'acuity limit', 'no pitch fine enough']) assert.equal(fieldKit.includes(old), false, `Field Kit still says ${old}`);
  for (const term of ['Inside closest acceptable', 'Pixels may be visible', 'Pixels blend', '1 m per mm of pitch', '10x rule', 'Fine text needs more margin than video', 'camera moiré']) assert.ok(calculator.includes(term), `calculator: ${term}`);
  for (const term of ['Pixel blend limit', '20/20 eye, 1 arcminute', 'closest acceptable', '1 m per mm', 'Fine text needs more margin than video', 'moiré']) assert.ok(fieldKit.includes(term), `Field Kit: ${term}`);
});
