import test from 'node:test';
import assert from 'node:assert/strict';
import { addRecord, empty, updateRecord, validate, handoff } from './model.mjs';
import { calendarFile, callRows, parseTime } from './callsheet.mjs';
const now = new Date('2026-12-29T09:00:00.123Z');
const crewShow = () => {
  let doc = { ...empty(), show: 'River Gala', date: '2027-03-01' };
  doc = addRecord(doc, 'crew', 'Riley', '', {});
  doc = addRecord(doc, 'crew', 'Sam', 'Dock door', { role: 'Stagehand', call: '18:00', release: '02:00', contact: '555-0102' });
  return addRecord(doc, 'crew', 'Priya', 'Bring adapters; two, spare', { role: 'A1', call: '08:00', release: '17:30', contact: 'priya@example.com' });
};
const unfold = file => file.replace(/\r\n /g, '').split('\r\n');

test('typed times become 24 hour times and anything unclear is left alone', () => {
  for (const [typed, time] of [['08:00', '08:00'], ['8:00 AM', '08:00'], ['8am', '08:00'], ['12 a.m.', '00:00'], ['12:15pm', '12:15'], ['0730', '07:30'], ['800', '08:00'], ['23:59', '23:59']]) assert.equal(parseTime(typed), time, typed);
  for (const typed of ['', undefined, 'TBD', '8', '25:00', '13pm', '08:60', '8 or 9am', 'after lunch']) assert.equal(parseTime(typed), '', String(typed));
});
test('crew call details are optional, validated, and keep one saved shape whatever the edit order', () => {
  const old = { ...empty(), crew: [{ id: 'c1', name: 'Old crew', detail: '08:00 call', status: 'Called' }] };
  assert.equal(JSON.stringify(validate(old)), JSON.stringify(old));
  let doc = updateRecord(old, 'crew', 'c1', 'contact', '555-0101'); doc = updateRecord(doc, 'crew', 'c1', 'call', '08:00'); doc = updateRecord(doc, 'crew', 'c1', 'role', 'A1');
  assert.deepEqual(doc.crew[0], { id: 'c1', name: 'Old crew', detail: '08:00 call', status: 'Called', role: 'A1', call: '08:00', contact: '555-0101' });
  assert.equal(JSON.stringify(validate(doc)), JSON.stringify(doc));
  assert.equal(updateRecord(doc, 'crew', 'c1', 'call', 'soon'), doc);
  for (const field of ['contact', 'call', 'role']) doc = updateRecord(doc, 'crew', 'c1', field, '');
  assert.equal(JSON.stringify(doc), JSON.stringify(old));
  for (const bad of [{ call: '8am' }, { release: '24:00' }, { role: 7 }, { contact: 'x'.repeat(501) }]) assert.throws(() => validate({ ...old, crew: [{ ...old.crew[0], ...bad }] }), /call details/);
  assert.throws(() => validate({ ...old, crew: [], rooms: [{ id: 'r', name: 'Hall', detail: '', status: 'Ready', call: '08:00' }] }), /call details/);
});
test('the call sheet runs earliest first, unset times last, and leaves released crew off', () => {
  const doc = crewShow();
  assert.deepEqual(callRows(doc).map(row => row.name), ['Priya', 'Sam', 'Riley']);
  assert.deepEqual(callRows(updateRecord(doc, 'crew', doc.crew[2].id, 'status', 'Released')).map(row => row.name), ['Sam', 'Riley']);
  assert.equal(handoff(doc).crew.length, 3);
});
test('the calendar file holds each timed call in venue time, with no contacts', () => {
  const doc = crewShow(), file = calendarFile(doc, { place: 'Grand Hall, Boston', now }), lines = unfold(file);
  assert.equal(lines.filter(line => line === 'BEGIN:VEVENT').length, 2);
  assert.deepEqual(lines.filter(line => /^DT(START|END)/.test(line)), ['DTSTART:20270301T080000', 'DTEND:20270301T173000', 'DTSTART:20270301T180000', 'DTEND:20270302T020000']);
  assert.ok(lines.includes('SUMMARY:River Gala call: Priya\\, A1')); assert.ok(lines.includes('LOCATION:Grand Hall\\, Boston'));
  assert.ok(lines.includes('DESCRIPTION:Role: A1\\nBring adapters\\; two\\, spare')); assert.ok(lines.includes('DTSTAMP:20261229T090000Z'));
  assert.doesNotMatch(file, /priya@example|555-0102/); assert.ok(file.endsWith('END:VCALENDAR\r\n'));
  assert.equal(new Set(lines.filter(line => line.startsWith('UID:'))).size, 2);
  assert.equal(calendarFile(doc, { now }), calendarFile(structuredClone(doc), { now }), 'the same call keeps the same identity');
});
test('one person can have their own file, and long or accented text stays inside the line limit', () => {
  let doc = crewShow(); const sam = doc.crew[1];
  doc = updateRecord(doc, 'crew', sam.id, 'detail', 'é🎥'.repeat(80)); doc = updateRecord(doc, 'crew', sam.id, 'release', '');
  const file = calendarFile(doc, { id: sam.id, now });
  assert.equal(unfold(file).filter(line => line === 'BEGIN:VEVENT').length, 1); assert.doesNotMatch(file, /DTEND|Priya/);
  assert.ok(file.split('\r\n').every(line => new TextEncoder().encode(line).length <= 75));
  assert.ok(unfold(file).includes(`DESCRIPTION:Role: Stagehand\\n${'é🎥'.repeat(80)}`));
});
test('no calendar file is made without a show name, a date or a call time', () => {
  const doc = crewShow();
  assert.throws(() => calendarFile({ ...doc, show: ' ' }), /Name the show/); assert.throws(() => calendarFile({ ...doc, date: '' }), /show date/);
  assert.throws(() => calendarFile(doc, { id: doc.crew[0].id }), /call time/); assert.throws(() => calendarFile({ ...doc, crew: [] }), /call time/);
});
