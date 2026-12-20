import { useEffect, useMemo, useState } from "react";
import type { RecordRow } from "../../../show-ops/model.mjs";
import {
  activeDay, addDay, addRoom, addSession, applyParsedDay, emptySchedule, formatTime, fromAomBoard, isPinched, liveAt, minutes, moveRoom,
  parseScheduleText, pinchesOf, removeDay, removeRoom, removeSession, scheduleText, selectDay, setTurnWindow, todayKey, turnsOf,
  updateDay, updateRoom, updateSession, windowOf, type ParsedDay, type Schedule,
} from "../../../show-ops/timeline.mjs";
import type { ShowDocument } from "./model";

/* Show Board timeline panels (show-ops/timeline.mjs): rooms by time for any
   show, the turn stack with pinch windows, and the schedule import. Every
   edit is an unsaved Show Ops edit; Save stays explicit. */

type Edit = (fn: (schedule: Schedule) => Schedule, done?: string) => void;
type Props = { doc: ShowDocument; edit: Edit; notify: (text: string, error?: boolean) => void };

export const scheduleOf = (doc: ShowDocument): Schedule => doc.schedule ?? emptySchedule();
const nowMinutes = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
function useClock() {
  const [now, setNow] = useState(nowMinutes);
  const [today, setToday] = useState(todayKey);
  useEffect(() => { const timer = setInterval(() => { setNow(nowMinutes()); setToday(todayKey()); }, 30000); return () => clearInterval(timer); }, []);
  return { now, today };
}
const range = (start: number, end: number) => `${formatTime(start)} to ${formatTime(end)}`;

function readiness(rooms: RecordRow[], name: string) {
  const key = name.trim().toLowerCase();
  return rooms.find(row => row.name.trim().toLowerCase() === key)?.status || "";
}

function DayTabs({ schedule, edit }: { schedule: Schedule; edit: Edit }) {
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState("");
  const [date, setDate] = useState("");
  const [copy, setCopy] = useState(true);
  return <div className="board-days">
    <div className="board-daytabs" role="group" aria-label="Show days">
      {schedule.days.map(day => <button type="button" key={day.id} aria-pressed={day.id === schedule.activeDay} onClick={() => edit(s => selectDay(s, day.id))}>{day.label}</button>)}
      <button type="button" className="board-add-day" aria-expanded={adding} onClick={() => setAdding(v => !v)}>+ Day</button>
    </div>
    {adding && <form className="board-form" onSubmit={event => { event.preventDefault(); edit(s => addDay(s, { label, date, copyRooms: copy }), "Day added as an unsaved edit."); setAdding(false); setLabel(""); setDate(""); }}>
      <label>Day label<input name="day-label" maxLength={80} value={label} onChange={e => setLabel(e.target.value)} placeholder="e.g. Load in" /></label>
      <label>Date<input name="day-date" type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      {schedule.days.length > 0 && <label className="board-check"><input type="checkbox" checked={copy} onChange={e => setCopy(e.target.checked)} />Copy this day's rooms</label>}
      <button className="primary" type="submit">Add day</button>
    </form>}
  </div>;
}

export function TimelinePanel({ doc, edit, notify }: Props) {
  const schedule = scheduleOf(doc);
  const day = activeDay(schedule);
  const { now, today } = useClock();
  const [selected, setSelected] = useState<{ roomId: string; sessionId?: string } | null>(null);
  const [roomName, setRoomName] = useState("");
  const [roomGroup, setRoomGroup] = useState("");
  const axis = useMemo(() => windowOf(day), [day]);
  const turns = useMemo(() => turnsOf(day), [day]);
  const pinches = useMemo(() => pinchesOf(turns, schedule.turnWindow), [turns, schedule.turnWindow]);
  const pct = (value: number) => `${((value - axis.start) / axis.span) * 100}%`;
  const hours = [] as number[];
  for (let h = axis.start; h <= axis.end; h += 60) hours.push(h);
  const isToday = Boolean(day?.date && day.date === today);
  const room = day?.rooms.find(item => item.id === selected?.roomId);
  const session = room?.sessions.find(item => item.id === selected?.sessionId);
  const safe = (fn: (s: Schedule) => Schedule, done?: string) => { try { edit(fn, done); } catch (error) { notify(error instanceof Error ? error.message : "Edit failed.", true); } };

  if (!day) return <div className="ops-scroll board" data-web2-scroll tabIndex={0} role="region" aria-label="Show board timeline">
    <h2>Show board</h2>
    <p className="ops-muted">Rooms down the side, sessions across the day. Turns between sessions and pinch windows, where several rooms turn at once, are worked out for you.</p>
    <DayTabs schedule={schedule} edit={safe} />
    <p className="ops-empty">Add the first day, or paste a schedule in Project, to start the board.</p>
  </div>;

  return <div className="ops-scroll board" data-web2-scroll tabIndex={0} role="region" aria-label="Show board timeline">
    <DayTabs schedule={schedule} edit={safe} />
    <p className="board-window">{day.label}{day.date && ` · ${day.date}`} · {range(axis.start, axis.end)}{isToday ? " · Today" : ""}</p>
    <div className="board-scroller" data-web2-scroll tabIndex={0} role="region" aria-label={`Room timeline for ${day.label}`}>
      <div className="board-grid" style={{ ["--board-hours" as string]: String(axis.span / 60) }}>
        <div className="board-axis" aria-hidden="true"><span />
          <div className="board-ticks">{hours.map(h => <i key={h} style={{ left: pct(h) }}>{formatTime(h)}</i>)}</div>
        </div>
        {day.rooms.length === 0 && <p className="ops-empty board-norooms">No rooms on this day yet. Add one below.</p>}
        {day.rooms.map(item => {
          const state = readiness(doc.rooms, item.name);
          return <div className="board-row" key={item.id} data-room={item.name}>
            <button type="button" className="board-room" aria-pressed={selected?.roomId === item.id && !selected.sessionId} onClick={() => setSelected({ roomId: item.id })}>
              <strong>{item.name}</strong>
              <small>{[item.group, state && `Readiness: ${state}`].filter(Boolean).join(" · ") || "\u00a0"}</small>
            </button>
            <div className="board-track">
              {pinches.map(pinch => <span key={`p${pinch.from}`} className="board-pinch" style={{ left: pct(pinch.from), width: `calc(${pct(pinch.to)} - ${pct(pinch.from)})` }} aria-hidden="true" />)}
              {isToday && now >= axis.start && now <= axis.end && <span className="board-now" style={{ left: pct(now) }} aria-hidden="true" />}
              {!item.sessions.length && item.note && <span className="board-note">{item.note}</span>}
              {item.sessions.map(x => {
                const start = minutes(x.start), end = minutes(x.end);
                const past = isToday && end <= now;
                return <button type="button" key={x.id} className={`board-session${x.cancelled ? " cancelled" : ""}${x.checked ? " checked" : ""}${past ? " past" : ""}`}
                  style={{ left: pct(start), width: `calc(${pct(end)} - ${pct(start)})` }} aria-pressed={selected?.sessionId === x.id}
                  aria-label={`${item.name}, ${range(start, end)}${x.title ? `, ${x.title}` : ""}${x.cancelled ? ", cancelled" : ""}${x.checked ? ", checked" : ""}`}
                  onClick={() => setSelected({ roomId: item.id, sessionId: x.id })}>
                  <span>{x.checked ? "\u2713 " : ""}{range(start, end)}</span>{x.title && <small>{x.title}</small>}
                </button>;
              })}
            </div>
          </div>;
        })}
      </div>
    </div>
    <p className="board-legend"><i className="board-swatch pinch" />Pinch: two or more rooms turn within {schedule.turnWindow} minutes · <i className="board-swatch checked" />Checked · <i className="board-swatch cancelled" />Cancelled</p>

    {room && session && <SessionEditor key={session.id} dayId={day.id} roomId={room.id} roomName={room.name} session={session} edit={safe} close={() => setSelected(null)} />}
    {room && !session && <RoomEditor key={room.id} dayId={day.id} room={room} edit={safe} close={() => setSelected(null)} />}

    <form className="board-form" onSubmit={event => { event.preventDefault(); if (!roomName.trim()) return; safe(s => addRoom(s, day.id, { name: roomName, group: roomGroup }), `${roomName.trim()} added as an unsaved edit.`); setRoomName(""); }}>
      <h3>Add a room</h3>
      <label>Room<input name="room-name" required maxLength={200} value={roomName} onChange={e => setRoomName(e.target.value)} placeholder="e.g. Ballroom A" /></label>
      <label>Group or floor<input name="room-group" maxLength={60} value={roomGroup} onChange={e => setRoomGroup(e.target.value)} placeholder="Optional" /></label>
      <button className="primary" type="submit">Add room</button>
    </form>
    <section className="board-form board-day-edit">
      <h3>This day</h3>
      <label>Day label<input name="edit-day-label" maxLength={80} value={day.label} onChange={e => safe(s => updateDay(s, day.id, "label", e.target.value))} /></label>
      <label>Date (turns on the live clock)<input name="edit-day-date" type="date" value={day.date} onChange={e => safe(s => updateDay(s, day.id, "date", e.target.value))} /></label>
      <label>Pinch threshold, minutes<input name="turn-window" type="number" min={5} max={240} step={5} value={schedule.turnWindow} onChange={e => safe(s => setTurnWindow(s, e.target.value))} /></label>
      <button type="button" className="ops-remove" onClick={() => { if (confirm(`Remove ${day.label} and its sessions from the board?`)) safe(s => removeDay(s, day.id), `${day.label} removed as an unsaved edit.`); }}>Remove day</button>
    </section>
  </div>;
}

function SessionEditor({ dayId, roomId, roomName, session, edit, close }: { dayId: string; roomId: string; roomName: string; session: Schedule["days"][number]["rooms"][number]["sessions"][number]; edit: Edit; close: () => void }) {
  const [start, setStart] = useState(session.start);
  const [end, setEnd] = useState(session.end);
  const [title, setTitle] = useState(session.title);
  return <section className="board-form board-editor" aria-label="Session">
    <h3>{roomName} · {range(minutes(session.start), minutes(session.end))}</h3>
    <div className="board-toggles">
      <button type="button" className={session.checked ? "" : "primary"} aria-pressed={session.checked} onClick={() => edit(s => updateSession(s, dayId, roomId, session.id, { checked: !session.checked }))}>{session.checked ? "Checked \u2713" : "Mark checked"}</button>
      <button type="button" aria-pressed={session.cancelled} onClick={() => edit(s => updateSession(s, dayId, roomId, session.id, { cancelled: !session.cancelled }))}>{session.cancelled ? "Cancelled" : "Mark cancelled"}</button>
    </div>
    <form onSubmit={event => { event.preventDefault(); edit(s => updateSession(s, dayId, roomId, session.id, { start, end, title }), "Session updated as an unsaved edit."); }}>
      <label>Start<input name="session-start" type="time" required value={start} onChange={e => setStart(e.target.value)} /></label>
      <label>End<input name="session-end" type="time" required value={end} onChange={e => setEnd(e.target.value)} /></label>
      <label className="board-wide">Title<input name="session-title" maxLength={200} value={title} onChange={e => setTitle(e.target.value)} /></label>
      <button className="primary" type="submit">Apply</button>
      <button type="button" className="ops-remove" onClick={() => { edit(s => removeSession(s, dayId, roomId, session.id), "Session removed as an unsaved edit."); close(); }}>Remove session</button>
      <button type="button" onClick={close}>Close</button>
    </form>
  </section>;
}

function RoomEditor({ dayId, room, edit, close }: { dayId: string; room: Schedule["days"][number]["rooms"][number]; edit: Edit; close: () => void }) {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [title, setTitle] = useState("");
  return <section className="board-form board-editor" aria-label="Room">
    <h3>{room.name}</h3>
    <form onSubmit={event => { event.preventDefault(); edit(s => addSession(s, dayId, room.id, { start, end, title }), `Session added to ${room.name} as an unsaved edit.`); setTitle(""); setStart(end); setEnd(""); }}>
      <label>Start<input name="new-start" type="time" required value={start} onChange={e => setStart(e.target.value)} /></label>
      <label>End<input name="new-end" type="time" required value={end} onChange={e => setEnd(e.target.value)} /></label>
      <label className="board-wide">Session title<input name="new-title" maxLength={200} value={title} onChange={e => setTitle(e.target.value)} placeholder="Optional" /></label>
      <button className="primary" type="submit">Add session</button>
    </form>
    <label>Room name<input name="edit-room-name" maxLength={200} value={room.name} onChange={e => edit(s => updateRoom(s, dayId, room.id, "name", e.target.value))} /></label>
    <label>Group or floor<input name="edit-room-group" maxLength={60} value={room.group} onChange={e => edit(s => updateRoom(s, dayId, room.id, "group", e.target.value))} /></label>
    <label>Note<input name="edit-room-note" maxLength={500} value={room.note} onChange={e => edit(s => updateRoom(s, dayId, room.id, "note", e.target.value))} placeholder="e.g. Dark today" /></label>
    <div className="board-toggles">
      <button type="button" onClick={() => edit(s => moveRoom(s, dayId, room.id, -1))}>Move up</button>
      <button type="button" onClick={() => edit(s => moveRoom(s, dayId, room.id, 1))}>Move down</button>
      <button type="button" className="ops-remove" onClick={() => { if (confirm(`Remove ${room.name} and its sessions from this day?`)) { edit(s => removeRoom(s, dayId, room.id), `${room.name} removed as an unsaved edit.`); close(); } }}>Remove room</button>
      <button type="button" onClick={close}>Close</button>
    </div>
  </section>;
}

export function TurnsPanel({ doc, notify }: Omit<Props, "edit">) {
  const schedule = scheduleOf(doc);
  const day = activeDay(schedule);
  const { now, today } = useClock();
  const turns = useMemo(() => turnsOf(day), [day]);
  const pinches = useMemo(() => pinchesOf(turns, schedule.turnWindow), [turns, schedule.turnWindow]);
  const isToday = Boolean(day?.date && day.date === today);
  const live = isToday ? liveAt(day, now) : null;
  const copy = async () => {
    try { await navigator.clipboard.writeText(scheduleText(schedule, doc.show)); notify("Board summary copied."); }
    catch { notify("Copy was blocked by the browser. Select the turn stack and copy it by hand.", true); }
  };
  if (!day) return <div className="ops-scroll" data-web2-scroll tabIndex={0} role="region" aria-label="Turn stack"><p className="ops-empty">No show days yet. Add one in Timeline.</p></div>;
  const lastOut = turns.filter(t => t.kind === "last").sort((a, b) => b.from - a.from)[0];
  return <div className="ops-scroll board-turns" data-web2-scroll tabIndex={0} role="region" aria-label="Turn stack">
    <div className="board-turns-head"><h2>{day.label}</h2><button type="button" onClick={() => void copy()}>Copy summary</button></div>
    {live ? <section className="board-live" aria-label="Live now">
      <h3>Live now</h3>
      {live.live.length ? <ul>{live.live.map(x => <li key={x.session.id}><strong>{x.room}</strong><span>until {formatTime(minutes(x.session.end))}{x.session.title && ` · ${x.session.title}`}</span></li>)}</ul> : <p className="ops-empty">Nothing in session.</p>}
      <h3>Next turns</h3>
      {live.next.length ? <ul>{live.next.map(t => <li key={`${t.roomId}${t.from}`}><strong>{t.room}</strong><span>{t.kind === "turn" ? `${range(t.from, t.to!)} · ${t.gap} min${t.from <= now ? " · turning now" : ""}` : `last out ${formatTime(t.from)}`}</span></li>)}</ul> : <p className="ops-empty">No turns left today.</p>}
    </section> : <p className="ops-muted">Live now and next turns appear when this day's date is today.</p>}
    <section aria-label="Pinch windows">
      <h3>Pinch windows <span>{pinches.length}</span></h3>
      {pinches.length ? <ul>{pinches.map(p => <li key={p.from}><strong>{range(p.from, p.to)}</strong><span>{p.rooms.length} rooms turn: {p.rooms.join(", ")}</span></li>)}</ul> : <p className="ops-empty">No pinch windows at {schedule.turnWindow} minutes.</p>}
    </section>
    <section aria-label="Turn stack">
      <h3>Turn stack <span>{turns.filter(t => t.kind === "turn").length}</span></h3>
      {turns.length ? <ol className="board-stack">{turns.map(t => <li key={`${t.roomId}${t.from}`} className={t.kind === "turn" && isPinched(t, pinches) ? "pinched" : t.kind}>
        <strong>{formatTime(t.from)}</strong>
        <span>{t.room}{t.kind === "turn" ? ` turns, next in at ${formatTime(t.to!)} (${t.gap} min)${isPinched(t, pinches) ? " · pinch" : ""}` : " last out"}</span>
      </li>)}</ol> : <p className="ops-empty">No sessions on this day.</p>}
      {lastOut && <p className="ops-muted">Last out: {lastOut.room} at {formatTime(lastOut.from)}</p>}
    </section>
  </div>;
}

/* Project panel section: paste a schedule, or bring in an AOM board file. */
export function ScheduleImport({ doc, edit, notify }: Props) {
  const schedule = scheduleOf(doc);
  const [raw, setRaw] = useState("");
  const [target, setTarget] = useState("new");
  const [date, setDate] = useState("");
  const [parsed, setParsed] = useState<ParsedDay | null>(null);
  const [board, setBoard] = useState<Schedule | null>(null);
  const read = () => {
    try { setParsed(parseScheduleText(raw)); setBoard(null); notify("Schedule read. Review it, then add it to the board."); }
    catch (error) { setParsed(null); notify(error instanceof Error ? error.message : "Schedule could not be read.", true); }
  };
  const file = async (input: File) => {
    try {
      if (input.size > 2000000) throw new Error("Choose a board file smaller than 2 MB.");
      const value = JSON.parse(await input.text());
      setBoard(fromAomBoard(value.board ?? value)); setParsed(null);
      notify("Board file read. Review it, then replace the show board.");
    } catch (error) { setBoard(null); notify(error instanceof SyntaxError ? "That file is not JSON. Nothing was changed." : error instanceof Error ? error.message : "Board file could not be read.", true); }
  };
  return <section className="board-import">
    <h2>Show board schedule</h2>
    <p>Paste a schedule: each room on its own line, its session times below it, a blank line between rooms. Times like <code>10:45a to 12:15p Keynote</code> or <code>9:00 - 10:30</code> work, and CANCELLED marks a cancelled session. The AOM board's Copy text pastes as is.</p>
    <label>Schedule text<textarea name="schedule-text" rows={6} maxLength={100000} value={raw} onChange={e => { setRaw(e.target.value); setParsed(null); }} placeholder={"Ballroom A\n9:00 to 10:30 Opening keynote\n10:45 to 12:15 Breakout\n\nBallroom B\n1:00 to 2:30 Awards"} /></label>
    <div className="board-toggles">
      <label>Add to<select name="schedule-target" value={target} onChange={e => setTarget(e.target.value)}><option value="new">A new day</option>{schedule.days.map(day => <option key={day.id} value={day.id}>{day.label}</option>)}</select></label>
      {target === "new" && <label>Date<input name="schedule-date" type="date" value={date} onChange={e => setDate(e.target.value)} /></label>}
    </div>
    <button type="button" onClick={read}>Read schedule</button>
    {parsed && <div className="ops-preview" id="schedule-preview">
      <strong>{parsed.label || (target === "new" ? "New day" : schedule.days.find(d => d.id === target)?.label)}</strong>
      <p>{parsed.rooms.length} rooms · {parsed.rooms.reduce((n, r) => n + r.sessions.length, 0)} sessions · {parsed.rooms.reduce((n, r) => n + r.sessions.filter(s => s.cancelled).length, 0)} cancelled{parsed.problems.length ? ` · ${parsed.problems.length} lines skipped: ${parsed.problems.join("; ")}` : ""}</p>
      <ul>{parsed.rooms.map(r => <li key={r.name}><strong>{r.name}</strong><span>{r.sessions.map(s => `${formatTime(minutes(s.start))} to ${formatTime(minutes(s.end))}${s.cancelled ? " (cancelled)" : ""}`).join(", ") || r.note || "No sessions"}</span></li>)}</ul>
      <div className="ops-preview-actions">
        <button type="button" className="primary" id="confirm-schedule" onClick={() => { edit(s => applyParsedDay(s, parsed, { dayId: target === "new" ? "" : target, date: target === "new" ? date : "" }), "Schedule added to the board as unsaved edits. Review it in Timeline, then Save."); setParsed(null); setRaw(""); }}>Add to the board</button>
        <button type="button" onClick={() => { setParsed(null); notify("Schedule import cancelled. Nothing changed."); }}>Cancel</button>
      </div>
    </div>}
    <label>AOM board file (JSON)<input name="aom-board" type="file" accept="application/json,.json" onChange={event => { const input = event.target.files?.[0]; event.target.value = ""; if (input) void file(input); }} /></label>
    {board && <div className="ops-preview">
      <strong>{board.days.length} days · {board.days.reduce((n, d) => n + d.rooms.length, 0)} room rows · {board.days.reduce((n, d) => n + d.rooms.reduce((m, r) => m + r.sessions.length, 0), 0)} sessions</strong>
      <p>Replaces the current show board{schedule.days.length ? ` (${schedule.days.length} days)` : ""}. Rooms, crew and tasks are not touched.</p>
      <div className="ops-preview-actions">
        <button type="button" className="primary" onClick={() => { edit(() => board, "Board file loaded as unsaved edits. Review it in Timeline, then Save."); setBoard(null); }}>Replace the show board</button>
        <button type="button" onClick={() => { setBoard(null); notify("Board file import cancelled. Nothing changed."); }}>Cancel</button>
      </div>
    </div>}
  </section>;
}
