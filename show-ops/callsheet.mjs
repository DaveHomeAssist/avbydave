/* Crew call sheet and calendar file. Reads a Show Ops document and never changes it.
   Times are the venue's wall clock: the calendar file carries no time zone. */
export const isTime = value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
// Reads the times people type: 08:00, 8:00 AM, 8am, 0800. Anything else is left alone.
export function parseTime(value) {
  const match = /^\s*(\d{1,2})(?::?([0-5]\d))?\s*([ap])?\.?(?:m\.?)?\s*$/i.exec(value || '');
  if (!match || (!match[2] && !match[3])) return '';
  let hour = Number(match[1]);
  if (match[3]) {
    if (hour < 1 || hour > 12) return '';
    hour = hour % 12 + (match[3].toLowerCase() === 'p' ? 12 : 0);
  }
  const time = `${String(hour).padStart(2, '0')}:${match[2] || '00'}`;
  return isTime(time) ? time : '';
}
// Everyone still on the call, earliest first. People without a time come last.
export function callRows(doc) {
  return doc.crew.filter(row => row.status !== 'Released').map((row, index) => ({ row, index }))
    .sort((a, b) => (a.row.call || '99').localeCompare(b.row.call || '99') || a.index - b.index).map(entry => entry.row);
}
const escape = value => value.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/([;,])/g, '\\$1');
// RFC 5545: a line holds at most 75 bytes, and a continuation starts with a space.
function fold(line) {
  const encoder = new TextEncoder(), lines = [];
  let current = '', size = 0;
  for (const character of line) {
    const bytes = encoder.encode(character).length;
    if (size + bytes > 75) { lines.push(current); current = ' '; size = 1; }
    current += character; size += bytes;
  }
  return [...lines, current].join('\r\n');
}
const compact = date => date.replace(/-/g, '');
const clock = time => `${time.replace(':', '')}00`;
function nextDay(date) { const day = new Date(`${date}T00:00:00Z`); day.setUTCDate(day.getUTCDate() + 1); return day.toISOString().slice(0, 10); }
/* One event per timed crew member, or only the member named by `id`. Contacts stay
   off the file because it is made to be passed around. */
export function calendarFile(doc, { id, place = '', now = new Date() } = {}) {
  if (!doc.show.trim()) throw new Error('Name the show before making a calendar file.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(doc.date)) throw new Error('Set the show date before making a calendar file.');
  const rows = callRows(doc).filter(row => row.call && (!id || row.id === id));
  if (!rows.length) throw new Error('Add a call time before making a calendar file.');
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AV by Dave//Show Ops call sheet//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const row of rows) {
    const about = [row.role && `Role: ${row.role}`, row.detail].filter(Boolean).join('\n');
    lines.push('BEGIN:VEVENT', `UID:${encodeURIComponent(row.id)}-${compact(doc.date)}@avbydave.com`, `DTSTAMP:${stamp}`, `DTSTART:${compact(doc.date)}T${clock(row.call)}`);
    // A release at or before the call is the next morning. Without one, the event marks the call only.
    if (row.release) lines.push(`DTEND:${compact(row.release > row.call ? doc.date : nextDay(doc.date))}T${clock(row.release)}`);
    lines.push(`SUMMARY:${escape(`${doc.show.trim()} call: ${row.name}${row.role ? `, ${row.role}` : ''}`)}`);
    if (place) lines.push(`LOCATION:${escape(place)}`);
    if (about) lines.push(`DESCRIPTION:${escape(about)}`);
    lines.push('END:VEVENT');
  }
  return [...lines, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
