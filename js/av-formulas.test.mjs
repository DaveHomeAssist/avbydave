import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { loadAmps, throwDistance, throwRatio, imageWidth, ledWallLayout, ledViewingRule, acuityMaxPitchMm } from './av-formulas.mjs';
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
test('LED viewing uses one model: a 1 m per mm minimum and the acuity distance Field Kit uses', () => {
  const rule = ledViewingRule(2.9);
  assert.equal(rule.minimumM, 2.9);
  close(rule.acuityM, 9.9702);
  for (const pitch of [1.5, 2.6, 2.9, 3.9, 5.9]) close(acuityMaxPitchMm(ledViewingRule(pitch).acuityM), pitch);
  // A P2.9 wall with the nearest viewer at 9 m used to read as optimal in the calculator while Field Kit rejected it.
  assert.ok(9 < ledViewingRule(2.9).acuityM && acuityMaxPitchMm(9) < 2.9);
  close(acuityMaxPitchMm(10), 2.9086678301337985);
  for (const distance of [3, 6, 10, 18, 40]) close(pitchChoice(distance, [1.5, 2.6, 2.9, 3.9, 5.9], 'balanced', 'none').maxPitch, acuityMaxPitchMm(distance));
});
