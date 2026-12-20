import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,validPlan,legacyPreview,mergeLegacy,counts} from './model.mjs';
test('legacy originals retained without replacing existing rows',()=>{const source={schema:'system-by-dave.power-plan.v1',circuits:[{id:'a',circuit:'C1',capacity:'20',draw:'12',status:'issue',notes:'keep'}]};const base=blank();base.records.push({id:'old',type:'cable',name:'old',status:'tested',source:'Rack A',destination:'Stage left'});const next=mergeLegacy(base,legacyPreview(source));assert.equal(next.records.length,2);assert.deepEqual(next.legacySources[0],source);assert.equal(next.records[1].sourceRecord.notes,'keep');assert.equal(base.records.length,1);assert.equal(counts(next.records).issues,1);assert.equal(counts([{type:'power',capacity:'10',draw:'12',status:'planned'}]).issues,1);validPlan(next);});
test('invalid source and unsupported saved plan fail before mutation',()=>{assert.throws(()=>legacyPreview({schema:'unknown',items:[]}));assert.throws(()=>legacyPreview({schema:'system-by-dave.network-plan.v1',devices:[null]}));assert.throws(()=>validPlan({schema:'future'}));});
test('merge refuses oversized result without changing current plan',()=>{const plan=blank();plan.records=Array.from({length:1999},(_,i)=>({id:`r${i}`,type:'power',name:'C',status:'planned'}));const source={schema:'system-by-dave.power-plan.v1',circuits:[{circuit:'C1'},{circuit:'C2'}]};assert.throws(()=>mergeLegacy(plan,legacyPreview(source)),/supported size/);assert.equal(plan.records.length,1999);plan.records=[];plan.legacySources=Array.from({length:100},()=>({schema:'source'}));assert.throws(()=>mergeLegacy(plan,legacyPreview(source)),/supported size/);assert.equal(plan.legacySources.length,100);});
test('malformed render fields rejected before adoption',()=>{for(const patch of [{issue:{}},{status:''},{location:42}]){const plan=blank();plan.records=[{id:'r1',type:'power',name:'C1',status:'planned',...patch}];assert.throws(()=>validPlan(plan));}});
test('legacy issue notes enter actionable queue and original stays exact',()=>{const source={schema:'system-by-dave.network-plan.v1',devices:[{id:'n1',device:'Core',status:'issue',notes:'Port 8 is down'}]};const merged=mergeLegacy(blank(),legacyPreview(source));assert.equal(merged.records[0].issue,'Port 8 is down');assert.deepEqual(merged.records[0].sourceRecord,source.devices[0]);assert.equal(counts(merged.records).issues,1);});

test('pull from saved plans adds linked rows, refreshes only its own rows and marks removed sources', async () => {
  const { pullFromPlans, blank: empty, validPlan: valid, issueFor: issue, counts: tally } = await import('./model.mjs');
  const video = routes => JSON.stringify({ schema: 'system-by-dave.av-video.v1', routes });
  const audio = JSON.stringify({ schema: 'system-by-dave.av-audio.v1', signalFlow: { version: 1, devices: [{ id: 'd1', name: 'Console' }, { id: 'd2', name: 'Amp rack' }], connections: [{ id: 'w1', source: 'd1', target: 'd2', level: 'line', label: '', sourcePort: 'L', targetPort: 'A' }] } });
  const lighting = JSON.stringify({ schema: 'system-by-dave.av-lighting.v1', items: [{ id: 'a', universe: '1' }, { id: 'b', universe: '1' }, { id: 'c', universe: '2' }, { id: 'd', universe: '' }] });
  const routes = [{ id: 'r1', route: 'PGM', source: 'Switcher', destination: 'Projector', connector: '3G SDI' }, { id: 'r2', route: '', source: 'Cam 1', destination: 'Switcher', connector: '' }, { id: 'r3', source: '', destination: '' }];
  const hand = { id: 'hand', type: 'cable', name: 'Hand made', status: 'pulled', source: 'A', destination: 'B' };
  const start = { ...empty(), records: [hand] };

  const first = pullFromPlans(start, { video: video(routes), audio, lighting });
  assert.equal(start.records.length, 1, 'the working plan is not changed by a preview');
  assert.deepEqual(first.summary.map(row => [row.pack, row.state, row.added]), [['video', 'read', 2], ['audio', 'read', 1], ['lighting', 'read', 2]]);
  assert.equal(first.changes, 5);
  const byId = id => first.plan.records.find(row => row.pulled?.id === id);
  assert.deepEqual({ type: byId('r1').type, name: byId('r1').name, source: byId('r1').source, destination: byId('r1').destination, status: byId('r1').status }, { type: 'cable', name: 'PGM · 3G SDI', source: 'Switcher', destination: 'Projector', status: 'planned' });
  assert.equal(byId('r2').name, 'Cam 1 → Switcher');
  assert.deepEqual([byId('w1').name, byId('w1').source, byId('w1').destination], ['Console L → Amp rack A · line level', 'Console L', 'Amp rack A']);
  assert.deepEqual([byId('universe:1').type, byId('universe:1').name, byId('universe:2').name], ['network', 'Lighting universe 1 · 2 fixtures', 'Lighting universe 2 · 1 fixture']);
  valid(first.plan);

  // The operator works on a pulled row; a second pull keeps that work and changes nothing.
  const worked = { ...first.plan, records: first.plan.records.map(row => row.pulled?.id === 'r1' ? { ...row, status: 'tested', location: 'FOH snake' } : row) };
  const same = pullFromPlans(worked, { video: video(routes), audio, lighting });
  assert.equal(same.changes, 0);
  assert.equal(same.plan, worked);

  // Video renames one route and drops another; Audio is unreadable and Lighting has nothing saved.
  const second = pullFromPlans(worked, { video: video([{ ...routes[0], destination: 'LED wall' }]), audio: '{bad', lighting: null });
  assert.deepEqual(second.summary.map(row => [row.pack, row.state, row.updated ?? 0, row.removed ?? 0]), [['video', 'read', 1, 1], ['audio', 'unreadable', 0, 0], ['lighting', 'none', 0, 0]]);
  const after = id => second.plan.records.find(row => row.pulled?.id === id);
  assert.deepEqual([after('r1').destination, after('r1').status, after('r1').location], ['LED wall', 'tested', 'FOH snake']);
  assert.equal(after('r2').pulled.removed, true);
  assert.equal(issue(after('r2'), second.plan.records), 'Source removed from Video');
  assert.equal(second.plan.records.length, worked.records.length, 'a removed source never deletes a row');
  assert.deepEqual(second.plan.records[0], hand, 'hand made rows are never touched');
  assert.ok(after('w1') && !after('w1').pulled.removed, 'an unreadable source is skipped, not treated as empty');
  assert.equal(tally(second.plan.records).issues, 1);

  // The route comes back: the mark clears.
  const third = pullFromPlans(second.plan, { video: video(routes) });
  assert.equal(third.plan.records.find(row => row.pulled?.id === 'r2').pulled.removed, undefined);
  assert.throws(() => valid({ ...empty(), records: [{ id: 'x', type: 'cable', name: '', status: 'planned', pulled: { pack: 'other', id: 'a' } }] }), /pulled record link/);
});
