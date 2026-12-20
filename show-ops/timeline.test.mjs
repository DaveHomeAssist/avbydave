import test from 'node:test';
import assert from 'node:assert/strict';
import { empty, validate } from './model.mjs';
import { emptySchedule, validateSchedule, addDay, addRoom, addSession, updateSession, removeSession, removeRoom, moveRoom, removeDay, selectDay, setTurnWindow, updateDay, windowOf, turnsOf, pinchesOf, liveAt, activeDay, parseScheduleText, applyParsedDay, fromAomBoard, scheduleText, rangeOf, formatTime, isPinched } from './timeline.mjs';

const ids = () => { let n = 0; return () => `id-${++n}`; };

function sample() {
  const next = ids();
  let s = addDay(emptySchedule(), { label: 'Fri', date: '2026-07-31' }, next);
  const day = s.activeDay;
  s = addRoom(s, day, { name: 'Parlor A', group: 'Floor 2' }, next);
  s = addRoom(s, day, { name: 'Parlor B', group: 'Floor 2' }, next);
  s = addRoom(s, day, { name: 'Seminar C', note: 'No AV' }, next);
  const [a, b] = activeDay(s).rooms;
  s = addSession(s, day, a.id, { start: '10:45', end: '12:15', title: 'Keynote' }, next);
  s = addSession(s, day, a.id, { start: '12:30', end: '14:00' }, next);
  s = addSession(s, day, b.id, { start: '12:00', end: '12:15' }, next);
  s = addSession(s, day, b.id, { start: '12:40', end: '13:30' }, next);
  return { s, day, a: a.id, b: b.id };
}

test('older Show Ops documents load unchanged without a schedule', () => {
  const doc = validate(empty());
  assert.equal('schedule' in doc, false);
  assert.deepEqual(validate(JSON.parse(JSON.stringify(doc))), doc);
});

test('a schedule round-trips through the Show Ops validator', () => {
  const { s } = sample();
  const doc = validate({ ...empty(), schedule: s });
  assert.deepEqual(doc.schedule, s);
  assert.deepEqual(validate(JSON.parse(JSON.stringify(doc))), doc);
});

test('invalid schedules are refused without changes', () => {
  const { s } = sample();
  const broken = JSON.parse(JSON.stringify(s));
  broken.days[0].rooms[0].sessions[0].end = '10:00';
  assert.throws(() => validateSchedule(broken), /Invalid show board session/);
  assert.throws(() => validateSchedule({ ...s, activeDay: 'missing' }), /active day/);
  assert.throws(() => validateSchedule({ ...s, turnWindow: 2 }), /turn window/);
  assert.throws(() => validate({ ...empty(), schedule: { days: 'x' } }), /days/);
});

test('turns, pinch windows and the axis come from the sessions', () => {
  const { s, day } = sample();
  const d = activeDay(s);
  assert.deepEqual(windowOf(d), { start: 600, end: 840, span: 240 });
  const turns = turnsOf(d);
  assert.deepEqual(turns.filter(t => t.kind === 'turn').map(t => [t.room, t.from, t.gap]), [['Parlor A', 735, 15], ['Parlor B', 735, 25]]);
  const pinches = pinchesOf(turns, 30);
  assert.equal(pinches.length, 1);
  assert.deepEqual(pinches[0].rooms.sort(), ['Parlor A', 'Parlor B']);
  assert.equal(isPinched(turns.find(t => t.kind === 'turn'), pinches), true);
  assert.equal(pinchesOf(turns, 10).length, 0);
  assert.equal(pinchesOf(turnsOf(activeDay(setTurnWindow(s, 20))), 20).length, 0);
  assert.equal(windowOf(null).span, 600);
  assert.ok(day);
});

test('cancelled sessions drop out of turns and live status', () => {
  const { s, day, a } = sample();
  const first = activeDay(s).rooms[0].sessions[0];
  const next = updateSession(s, day, a, first.id, { cancelled: true });
  assert.equal(turnsOf(activeDay(next)).some(t => t.roomId === a && t.kind === 'turn'), false);
  assert.deepEqual(liveAt(activeDay(s), 11 * 60).live.map(x => x.room), ['Parlor A']);
  assert.deepEqual(liveAt(activeDay(next), 11 * 60).live, []);
  assert.equal(liveAt(activeDay(s), 12 * 60 + 20).next[0].from, 12 * 60 + 15);
});

test('edits keep sessions ordered and refuse bad times', () => {
  const { s, day, a, b } = sample();
  assert.throws(() => addSession(s, day, a, { start: '14:00', end: '13:00' }), /End must be after start/);
  assert.throws(() => addSession(s, day, a, { start: '9', end: '10:00' }), /HH:MM/);
  const early = addSession(s, day, a, { start: '08:00', end: '09:00' }, () => 'early');
  assert.equal(activeDay(early).rooms[0].sessions[0].id, 'early');
  const checked = updateSession(early, day, a, 'early', { checked: true, title: 'Load in' });
  assert.deepEqual(activeDay(checked).rooms[0].sessions[0], { id: 'early', start: '08:00', end: '09:00', title: 'Load in', cancelled: false, checked: true });
  assert.equal(activeDay(removeSession(checked, day, a, 'early')).rooms[0].sessions.length, 2);
  assert.deepEqual(activeDay(moveRoom(s, day, b, -1)).rooms.map(r => r.name), ['Parlor B', 'Parlor A', 'Seminar C']);
  assert.equal(activeDay(removeRoom(s, day, b)).rooms.length, 2);
  assert.equal(activeDay(updateDay(s, day, 'label', 'Friday')).label, 'Friday');
  assert.equal(activeDay(updateDay(s, day, 'date', 'bad')).date, '2026-07-31');
});

test('a new day copies the room list without sessions; removing it moves the active day', () => {
  const { s, day } = sample();
  const two = addDay(s, { label: 'Sat', date: '2026-08-01' }, ids());
  assert.notEqual(two.activeDay, day);
  assert.deepEqual(activeDay(two).rooms.map(r => [r.name, r.group, r.sessions.length]), [['Parlor A', 'Floor 2', 0], ['Parlor B', 'Floor 2', 0], ['Seminar C', '', 0]]);
  assert.equal(selectDay(two, day).activeDay, day);
  assert.equal(removeDay(two, two.activeDay).activeDay, day);
  assert.equal(validateSchedule(two).days.length, 2);
  assert.throws(() => addDay(s, { date: '2026-02-30' }), /valid date/);
});

test('clock ranges read signs, suffixes and bare afternoon hours', () => {
  assert.deepEqual(rangeOf('10', '45', 'a', '12', '15', 'p'), [645, 735]);
  assert.deepEqual(rangeOf('11', '30', undefined, '1', '00', 'p'), [690, 780]);
  assert.deepEqual(rangeOf('2', '00', undefined, '3', '30', 'p'), [840, 930]);
  assert.deepEqual(rangeOf('9', '00', undefined, '10', '30', undefined), [540, 630]);
  assert.deepEqual(rangeOf('1', '00', undefined, '2', '30', undefined), [780, 870]);
  assert.deepEqual(rangeOf('13', '00', undefined, '14', '30', undefined), [780, 870]);
  assert.deepEqual(rangeOf('12', '00', undefined, '1', '30', undefined), [720, 810]);
  assert.equal(formatTime(540), '9a');
  assert.equal(formatTime(765), '12:45p');
});

test('pasted schedule text, including the AOM Copy text output, becomes a day', () => {
  const raw = 'AOM FRI JUL 31\n\nPARLOR A\n10:45a to 12:15p\n12:30p to 2p\n2:30p to 4p CANCELLED\n\nSEMINAR C\nNursing room · no AV\n\nWorst window: 12:15p to 12:30p, 2 rooms turn\nLast out: PARLOR A 4p';
  const parsed = parseScheduleText(raw);
  assert.equal(parsed.label, 'FRI JUL 31');
  assert.deepEqual(parsed.rooms.map(r => r.name), ['PARLOR A', 'SEMINAR C']);
  assert.deepEqual(parsed.rooms[0].sessions, [
    { start: '10:45', end: '12:15', title: '', cancelled: false },
    { start: '12:30', end: '14:00', title: '', cancelled: false },
    { start: '14:30', end: '16:00', title: '', cancelled: true },
  ]);
  assert.equal(parsed.rooms[1].note, 'Nursing room · no AV');
  const titled = parseScheduleText('Ballroom\n9:00 - 10:30 Opening keynote\n1:00 to 2:30 Awards (Cancelled)');
  assert.equal(titled.label, '');
  assert.deepEqual(titled.rooms[0].sessions.map(x => [x.start, x.end, x.title, x.cancelled]), [['09:00', '10:30', 'Opening keynote', false], ['13:00', '14:30', 'Awards', true]]);
  assert.throws(() => parseScheduleText('   '), /Paste a schedule/);

  const next = ids();
  const s = applyParsedDay(emptySchedule(), parsed, { date: '2026-07-31' }, next);
  assert.equal(activeDay(s).label, 'FRI JUL 31');
  assert.equal(activeDay(s).date, '2026-07-31');
  assert.equal(activeDay(s).rooms[0].sessions.length, 3);
  // Pasting the same sign into that day again adds nothing; rooms match by name.
  const again = applyParsedDay(s, parsePlain('parlor a\n10:45a to 12:15p\n4:15p to 5:45p'), { dayId: s.activeDay }, next);
  assert.equal(activeDay(again).rooms.length, 2);
  assert.equal(activeDay(again).rooms[0].sessions.length, 4);
  assert.deepEqual(validateSchedule(again), again);
});
const parsePlain = raw => parseScheduleText(raw);

test('an AOM saved board converts with floors, cancelled sessions and the active day', () => {
  const board = { active: 1, days: [
    { label: 'Fri Jul 31', rooms: [{ name: 'Parlor A', floor: '2', note: '', sessions: [{ s: '10:45', e: '12:15', id: '21424', dead: false }, { s: '14:30', e: '16:00', id: '21395', dead: true }] }] },
    { label: 'Sat Aug 1', rooms: [{ name: 'Horizons', floor: 'R', note: 'Reception', sessions: [] }] },
  ] };
  const s = fromAomBoard(board, ids());
  assert.equal(s.days.length, 2);
  assert.equal(activeDay(s).label, 'Sat Aug 1');
  assert.equal(activeDay(s).rooms[0].group, 'Rooftop');
  assert.deepEqual(s.days[0].rooms[0].sessions.map(x => [x.title, x.cancelled]), [['Session 21424', false], ['Session 21395', true]]);
  assert.equal(s.days[0].rooms[0].group, 'Floor 2');
  assert.throws(() => fromAomBoard({ days: [] }), /not an AOM/);
});

test('summary text names the worst window and last out', () => {
  const { s } = sample();
  const out = scheduleText(s, 'Gala');
  assert.match(out, /^GALA FRI\n/);
  assert.match(out, /10:45a to 12:15p Keynote/);
  assert.match(out, /Worst window: 12:15p to 12:40p, 2 rooms turn/);
  assert.match(out, /Last out: Parlor A 2p/);
  assert.match(out, /SEMINAR C\nNo AV/);
  assert.equal(scheduleText(emptySchedule()), '');
});
