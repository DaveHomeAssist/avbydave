// Show Board timeline: the reusable room-by-time schedule inside the Show Ops
// document. Rooms are rows, sessions are blocks on a shared time axis, and the
// gaps between sessions are the turns the crew has to make. Pinch windows are
// computed, never stored. Pure functions only; the console panels render it.

export const MAX_DAYS = 31;
export const MAX_ROOMS = 100;
export const MAX_SESSIONS = 60;
export const DEFAULT_TURN_WINDOW = 30;

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value, max) => typeof value === 'string' && value.length <= max;
const time = value => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
const validDate = value => value === '' || (/^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value);
const newId = () => crypto.randomUUID();

export const minutes = value => { const [h, m] = value.split(':').map(Number); return h * 60 + m; };
export const clock = total => `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
export function formatTime(total) {
  let h = Math.floor(total / 60); const m = total % 60; const suffix = h >= 12 && h < 24 ? 'p' : 'a';
  h = h % 12 || 12;
  return `${h}${m ? `:${String(m).padStart(2, '0')}` : ''}${suffix}`;
}

export const emptySchedule = () => ({ activeDay: '', turnWindow: DEFAULT_TURN_WINDOW, days: [] });

export function validateSchedule(value) {
  const fail = what => { throw new Error(`Invalid show board ${what}. Nothing was changed.`); };
  if (!isRecord(value) || !Array.isArray(value.days) || value.days.length > MAX_DAYS) fail('days');
  const turnWindow = value.turnWindow === undefined ? DEFAULT_TURN_WINDOW : value.turnWindow;
  if (!Number.isInteger(turnWindow) || turnWindow < 5 || turnWindow > 240) fail('turn window');
  const dayIds = new Set();
  const days = value.days.map(day => {
    if (!isRecord(day) || !text(day.id, 200) || !day.id || dayIds.has(day.id) || !text(day.label, 80) || !Array.isArray(day.rooms) || day.rooms.length > MAX_ROOMS) fail('day');
    const date = day.date === undefined ? '' : day.date;
    if (!text(date, 10) || !validDate(date)) fail('day date');
    dayIds.add(day.id);
    const roomIds = new Set();
    const rooms = day.rooms.map(room => {
      if (!isRecord(room) || !text(room.id, 200) || !room.id || roomIds.has(room.id) || !text(room.name, 200) || !text(room.group, 60) || !text(room.note, 500) || !Array.isArray(room.sessions) || room.sessions.length > MAX_SESSIONS) fail('room');
      roomIds.add(room.id);
      const sessionIds = new Set();
      const sessions = room.sessions.map(session => {
        if (!isRecord(session) || !text(session.id, 200) || !session.id || sessionIds.has(session.id) || !time(session.start) || !time(session.end) || minutes(session.end) <= minutes(session.start) || !text(session.title, 200) || typeof session.cancelled !== 'boolean' || typeof session.checked !== 'boolean') fail('session');
        sessionIds.add(session.id);
        return { id: session.id, start: session.start, end: session.end, title: session.title, cancelled: session.cancelled, checked: session.checked };
      });
      return { id: room.id, name: room.name, group: room.group, note: room.note, sessions };
    });
    return { id: day.id, label: day.label, date, rooms };
  });
  if (!text(value.activeDay, 200) || (value.activeDay && !dayIds.has(value.activeDay))) fail('active day');
  return { activeDay: value.activeDay || days[0]?.id || '', turnWindow, days };
}

export const activeDay = schedule => schedule.days.find(day => day.id === schedule.activeDay) || schedule.days[0] || null;
const liveSessions = room => room.sessions.filter(session => !session.cancelled).sort((a, b) => minutes(a.start) - minutes(b.start));

/* Axis bounds: whole hours around every session, at least two hours wide. */
export function windowOf(day) {
  let low = Infinity, high = -Infinity;
  for (const room of day?.rooms || []) for (const session of room.sessions) { low = Math.min(low, minutes(session.start)); high = Math.max(high, minutes(session.end)); }
  if (!Number.isFinite(low)) { low = 8 * 60; high = 18 * 60; }
  const start = Math.floor(low / 60) * 60;
  let end = Math.ceil(high / 60) * 60;
  if (end - start < 120) end = start + 120;
  return { start, end: Math.min(end, 24 * 60), span: Math.min(end, 24 * 60) - start };
}

/* Every turn (gap between consecutive live sessions in a room) and each room's last out. */
export function turnsOf(day) {
  const out = [];
  for (const room of day?.rooms || []) {
    const sessions = liveSessions(room);
    sessions.forEach((session, index) => {
      const next = sessions[index + 1];
      const from = minutes(session.end);
      if (next) {
        const gap = minutes(next.start) - from;
        if (gap >= 0) out.push({ roomId: room.id, room: room.name, group: room.group, from, to: minutes(next.start), gap, kind: 'turn' });
      } else out.push({ roomId: room.id, room: room.name, group: room.group, from, to: null, gap: null, kind: 'last' });
    });
  }
  return out.sort((a, b) => a.from - b.from || a.room.localeCompare(b.room));
}

/* Overlapping tight turns across two or more rooms: the windows where the crew is stretched. */
export function pinchesOf(turns, turnWindow = DEFAULT_TURN_WINDOW) {
  const clusters = [];
  for (const turn of turns.filter(item => item.kind === 'turn' && item.gap <= turnWindow)) {
    const last = clusters[clusters.length - 1];
    if (last && turn.from <= last.to) { last.to = Math.max(last.to, turn.to); last.items.push(turn); }
    else clusters.push({ from: turn.from, to: turn.to, items: [turn] });
  }
  return clusters.filter(cluster => new Set(cluster.items.map(item => item.roomId)).size >= 2)
    .map(cluster => ({ ...cluster, rooms: [...new Set(cluster.items.map(item => item.room))] }));
}

export const isPinched = (turn, pinches) => pinches.some(pinch => pinch.items.includes(turn));

/* What is in session at `now` (minutes), and the turns under way or still to come. */
export function liveAt(day, now, limit = 6) {
  const live = [];
  for (const room of day?.rooms || []) for (const session of liveSessions(room)) if (minutes(session.start) <= now && now < minutes(session.end)) live.push({ room: room.name, session });
  const next = turnsOf(day).filter(turn => turn.kind === 'turn' ? turn.to > now : turn.from >= now).slice(0, limit);
  return { live, next };
}

export const todayKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

function labelFor(date) {
  if (!date) return 'Day';
  const value = new Date(`${date}T12:00:00`);
  return value.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

/* ---------- edits ---------- */
const mapDay = (schedule, dayId, fn) => ({ ...schedule, days: schedule.days.map(day => day.id === dayId ? fn(day) : day) });
const mapRoom = (schedule, dayId, roomId, fn) => mapDay(schedule, dayId, day => ({ ...day, rooms: day.rooms.map(room => room.id === roomId ? fn(room) : room) }));

export function addDay(schedule, { label = '', date = '', copyRooms = true } = {}, nextId = newId) {
  if (schedule.days.length >= MAX_DAYS) throw new Error(`A show board holds up to ${MAX_DAYS} days.`);
  if (!validDate(date)) throw new Error('Choose a valid date or leave it empty.');
  const from = activeDay(schedule);
  const rooms = copyRooms && from ? from.rooms.map(room => ({ id: nextId(), name: room.name, group: room.group, note: '', sessions: [] })) : [];
  const day = { id: nextId(), label: (label.trim() || labelFor(date)).slice(0, 80), date, rooms };
  return { ...schedule, activeDay: day.id, days: [...schedule.days, day] };
}
export function updateDay(schedule, dayId, field, value) {
  if (field === 'label') return mapDay(schedule, dayId, day => ({ ...day, label: String(value).slice(0, 80) }));
  if (field === 'date' && validDate(value)) return mapDay(schedule, dayId, day => ({ ...day, date: value }));
  return schedule;
}
export function removeDay(schedule, dayId) {
  const days = schedule.days.filter(day => day.id !== dayId);
  return { ...schedule, days, activeDay: schedule.activeDay === dayId ? days[0]?.id || '' : schedule.activeDay };
}
export const selectDay = (schedule, dayId) => schedule.days.some(day => day.id === dayId) ? { ...schedule, activeDay: dayId } : schedule;
export function setTurnWindow(schedule, value) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 5 && n <= 240 ? { ...schedule, turnWindow: n } : schedule;
}

export function addRoom(schedule, dayId, { name, group = '', note = '' }, nextId = newId) {
  const day = schedule.days.find(item => item.id === dayId);
  if (!day || !name.trim()) return schedule;
  if (day.rooms.length >= MAX_ROOMS) throw new Error(`A day holds up to ${MAX_ROOMS} rooms.`);
  return mapDay(schedule, dayId, item => ({ ...item, rooms: [...item.rooms, { id: nextId(), name: name.trim().slice(0, 200), group: group.trim().slice(0, 60), note: note.trim().slice(0, 500), sessions: [] }] }));
}
export function updateRoom(schedule, dayId, roomId, field, value) {
  const max = { name: 200, group: 60, note: 500 }[field];
  if (!max || typeof value !== 'string') return schedule;
  return mapRoom(schedule, dayId, roomId, room => ({ ...room, [field]: value.slice(0, max) }));
}
export const removeRoom = (schedule, dayId, roomId) => mapDay(schedule, dayId, day => ({ ...day, rooms: day.rooms.filter(room => room.id !== roomId) }));
export function moveRoom(schedule, dayId, roomId, offset) {
  return mapDay(schedule, dayId, day => {
    const index = day.rooms.findIndex(room => room.id === roomId), to = index + offset;
    if (index < 0 || to < 0 || to >= day.rooms.length) return day;
    const rooms = day.rooms.slice(); const [room] = rooms.splice(index, 1); rooms.splice(to, 0, room);
    return { ...day, rooms };
  });
}

export function checkSession({ start, end }) {
  if (!time(start) || !time(end)) return 'Enter start and end as HH:MM.';
  if (minutes(end) <= minutes(start)) return 'End must be after start.';
  return '';
}
export function addSession(schedule, dayId, roomId, { start, end, title = '', cancelled = false }, nextId = newId) {
  const problem = checkSession({ start, end });
  if (problem) throw new Error(problem);
  const room = schedule.days.find(day => day.id === dayId)?.rooms.find(item => item.id === roomId);
  if (!room) return schedule;
  if (room.sessions.length >= MAX_SESSIONS) throw new Error(`A room holds up to ${MAX_SESSIONS} sessions a day.`);
  const session = { id: nextId(), start, end, title: title.trim().slice(0, 200), cancelled: Boolean(cancelled), checked: false };
  return mapRoom(schedule, dayId, roomId, item => ({ ...item, sessions: [...item.sessions, session].sort((a, b) => minutes(a.start) - minutes(b.start)) }));
}
export function updateSession(schedule, dayId, roomId, sessionId, patch) {
  const room = schedule.days.find(day => day.id === dayId)?.rooms.find(item => item.id === roomId);
  const current = room?.sessions.find(session => session.id === sessionId);
  if (!current) return schedule;
  const next = { ...current };
  for (const key of ['start', 'end', 'title']) if (typeof patch[key] === 'string') next[key] = key === 'title' ? patch[key].slice(0, 200) : patch[key];
  for (const key of ['cancelled', 'checked']) if (typeof patch[key] === 'boolean') next[key] = patch[key];
  const problem = checkSession(next);
  if (problem) throw new Error(problem);
  return mapRoom(schedule, dayId, roomId, item => ({ ...item, sessions: item.sessions.map(session => session.id === sessionId ? next : session).sort((a, b) => minutes(a.start) - minutes(b.start)) }));
}
export const removeSession = (schedule, dayId, roomId, sessionId) => mapRoom(schedule, dayId, roomId, room => ({ ...room, sessions: room.sessions.filter(session => session.id !== sessionId) }));

/* ---------- text in and out ---------- */
const T = String.raw`(\d{1,2})(?:[:.](\d{2}))?\s*([ap])?\.?m?\.?`;
const RANGE = new RegExp(String.raw`^\s*` + T + String.raw`\s*(?:-|–|—|to|until|thru)\s*` + T + String.raw`\b\s*(.*)$`, 'i');
const base = (hour, minute) => (Number(hour) % 12) * 60 + Number(minute || 0);
/* Clock range from a sign or list. A suffix on one end carries to the other;
   bare hours from 1 to 6 read as afternoon, the way a show day runs. */
export function rangeOf(h1, m1, a1, h2, m2, a2) {
  if (!a1 && !a2) {
    let start = Number(h1) * 60 + Number(m1 || 0), end = Number(h2) * 60 + Number(m2 || 0);
    if (Number(h1) >= 1 && Number(h1) < 7) start += 720;
    if (Number(h2) >= 1 && Number(h2) < 7) end += 720;
    if (end <= start && Number(h2) < 12) end += 720;
    return [start, end];
  }
  const pmEnd = (a2 || a1).toLowerCase() === 'p';
  let end = base(h2, m2) + (pmEnd ? 720 : 0);
  let start;
  if (a1) start = base(h1, m1) + (a1.toLowerCase() === 'p' ? 720 : 0);
  else { start = base(h1, m1) + (pmEnd ? 720 : 0); if (start >= end) start -= 720; }
  if (!a2 && end <= start) end += 720;
  return [start, end];
}

/* Plain text schedule, one block per room separated by blank lines:
     Ballroom A
     9:00 to 10:30 Opening keynote
     10:45a to 12:15p Breakout CANCELLED
   A first block of one line followed by other blocks is the day label.
   Accepts the AOM board's Copy text output. */
export function parseScheduleText(raw) {
  if (typeof raw !== 'string' || !raw.trim()) throw new Error('Paste a schedule first. Nothing was changed.');
  if (raw.length > 100000) throw new Error('Schedule text is limited to 100,000 characters. Nothing was changed.');
  const blocks = raw.replace(/\r/g, '').split(/\n\s*\n/).map(block => block.split('\n').map(line => line.trim()).filter(Boolean)).filter(block => block.length);
  let label = '';
  const rooms = [];
  const problems = [];
  blocks.forEach((block, index) => {
    if (/^(worst window|last out)\b/i.test(block[0])) return;
    if (index === 0 && block.length === 1 && blocks.length > 1 && !RANGE.test(block[0])) { label = block[0].replace(/^AOM\s+/i, '').slice(0, 80); return; }
    const [name, ...lines] = block;
    const room = { name: name.slice(0, 200), note: '', sessions: [] };
    const notes = [];
    for (const line of lines) {
      if (/^(worst window|last out)\b/i.test(line)) continue;
      const match = RANGE.exec(line);
      if (!match) { notes.push(line); continue; }
      const [, h1, m1, a1, h2, m2, a2, rest] = match;
      const [start, end] = rangeOf(h1, m1, a1, h2, m2, a2);
      if (start < 0 || end > 24 * 60 || end <= start) { problems.push(`${name}: ${line}`); continue; }
      const cancelled = /\bcancel+ed\b/i.test(rest);
      const title = rest.replace(/\(?\bcancel+ed\b\)?/ig, '').replace(/\s+/g, ' ').trim();
      room.sessions.push({ start: clock(start), end: clock(end), title: title.slice(0, 200), cancelled });
    }
    room.note = notes.filter(note => !/^no sessions$/i.test(note)).join(' · ').slice(0, 500);
    rooms.push(room);
  });
  if (!rooms.length) throw new Error('No rooms were found. Put each room name on its own line above its times. Nothing was changed.');
  return { label, rooms, problems };
}

/* Add a parsed day. Rooms match by name, case insensitive; new names are appended. */
export function applyParsedDay(schedule, parsed, { dayId = '', date = '' } = {}, nextId = newId) {
  let next = schedule, targetId = dayId;
  if (!targetId || !next.days.some(day => day.id === targetId)) {
    next = addDay(next, { label: parsed.label, date, copyRooms: false }, nextId);
    targetId = next.activeDay;
  }
  for (const room of parsed.rooms) {
    const day = next.days.find(item => item.id === targetId);
    let existing = day.rooms.find(item => item.name.trim().toLowerCase() === room.name.trim().toLowerCase());
    if (!existing) { next = addRoom(next, targetId, { name: room.name, note: room.note }, nextId); existing = next.days.find(item => item.id === targetId).rooms.at(-1); }
    else if (room.note && !existing.note) next = updateRoom(next, targetId, existing.id, 'note', room.note);
    for (const session of room.sessions) {
      const current = next.days.find(item => item.id === targetId).rooms.find(item => item.id === existing.id);
      if (current.sessions.some(item => item.start === session.start && item.end === session.end)) continue;
      next = addSession(next, targetId, existing.id, session, nextId);
    }
  }
  return { ...next, activeDay: targetId };
}

/* The AOM show board's saved board JSON (aom_show_board_v15) as a schedule. */
export function fromAomBoard(value, nextId = newId) {
  if (!isRecord(value) || !Array.isArray(value.days) || !value.days.length) throw new Error('This is not an AOM show board file. Nothing was changed.');
  const floors = { R: 'Rooftop' };
  const schedule = {
    activeDay: '', turnWindow: DEFAULT_TURN_WINDOW,
    days: value.days.slice(0, MAX_DAYS).map(day => ({
      id: nextId(), label: String(day.label || 'Day').slice(0, 80), date: '',
      rooms: (Array.isArray(day.rooms) ? day.rooms : []).slice(0, MAX_ROOMS).map(room => ({
        id: nextId(), name: String(room.name || 'Room').slice(0, 200), group: room.floor ? (floors[room.floor] || `Floor ${room.floor}`).slice(0, 60) : '', note: String(room.note || '').slice(0, 500),
        sessions: (Array.isArray(room.sessions) ? room.sessions : []).slice(0, MAX_SESSIONS).map(session => ({ id: nextId(), start: session.s, end: session.e, title: session.id ? `Session ${session.id}`.slice(0, 200) : '', cancelled: Boolean(session.dead), checked: false })),
      })),
    })),
  };
  const active = Number.isInteger(value.active) ? schedule.days[value.active] : null;
  schedule.activeDay = (active || schedule.days[0]).id;
  return validateSchedule(schedule);
}

export function scheduleText(schedule, show = '') {
  const day = activeDay(schedule);
  if (!day) return '';
  let out = `${show ? `${show} ` : ''}${day.label}`.toUpperCase() + '\n';
  for (const room of day.rooms) {
    out += `\n${room.name.toUpperCase()}\n`;
    const sessions = room.sessions.slice().sort((a, b) => minutes(a.start) - minutes(b.start));
    if (!sessions.length) { out += `${room.note || 'No sessions'}\n`; continue; }
    for (const session of sessions) out += `${formatTime(minutes(session.start))} to ${formatTime(minutes(session.end))}${session.title ? ` ${session.title}` : ''}${session.cancelled ? ' CANCELLED' : ''}\n`;
  }
  const turns = turnsOf(day), pinches = pinchesOf(turns, schedule.turnWindow);
  if (pinches.length) {
    const worst = pinches.reduce((a, b) => b.rooms.length > a.rooms.length ? b : a);
    out += `\nWorst window: ${formatTime(worst.from)} to ${formatTime(worst.to)}, ${worst.rooms.length} rooms turn`;
  }
  const last = turns.filter(turn => turn.kind === 'last').sort((a, b) => b.from - a.from)[0];
  if (last) out += `\nLast out: ${last.room} ${formatTime(last.from)}`;
  return out;
}
