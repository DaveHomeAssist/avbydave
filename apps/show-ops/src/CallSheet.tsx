import { useRef, useState } from "react";
import { download, errorText } from "../../shared/av-console/pack";
import { findJob, listJobs } from "../../shared/av-console/job";
import { calendarFile, callRows } from "../../../show-ops/callsheet.mjs";
import type { ShowDocument } from "./model";

const clock = (time?: string) => time ? new Date(`2000-01-01T${time}:00Z`).toLocaleTimeString(undefined, { timeZone: "UTC", hour: "numeric", minute: "2-digit" }) : "";
const longDate = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, { timeZone: "UTC", weekday: "long", year: "numeric", month: "long", day: "numeric" });
const fileName = (...parts: string[]) => parts.join(" ").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "show";

function printableSheet(sheet: HTMLElement, title: string): boolean {
  const page = window.open("", "_blank");
  if (!page) return false;
  page.opener = null;
  const doc = page.document;
  doc.title = title; doc.documentElement.lang = "en";
  const css = doc.createElement("style");
  css.textContent = `@page{margin:14mm}*{box-sizing:border-box}
    body{margin:0;font:11pt/1.35 Arial,sans-serif;color:#111;background:white;overflow-wrap:anywhere}
    h2{font-size:20pt;margin:0 0 1mm}p{margin:0 0 1mm}table{width:100%;border-collapse:collapse;margin-top:5mm}
    th,td{text-align:left;vertical-align:top;border-bottom:1px solid #999;padding:2mm 2mm 2mm 0}
    thead{display:table-header-group}tr{break-inside:avoid}th{font-size:9pt}td:first-child{font-weight:700;white-space:nowrap}
    aside{margin-top:6mm}button{min-height:44px;padding:.6rem 1rem;font:inherit}
    @media screen{body{padding:6mm;max-width:210mm}}
    @media print{aside{display:none}}`;
  const controls = doc.createElement("aside"), button = doc.createElement("button");
  button.type = "button"; button.textContent = "Print call sheet"; button.addEventListener("click", () => page.print());
  controls.append(button);
  doc.head.append(css); doc.body.append(doc.importNode(sheet, true), controls);
  return true;
}

/* The page the crew gets: show, date, place, times, roles and contacts. */
export function CallSheet({ doc, open, notify }: { doc: ShowDocument; open: (panel: string) => void; notify: (text: string, error?: boolean) => void }) {
  const [who, setWho] = useState("");
  const sheet = useRef<HTMLElement>(null);
  const rows = callRows(doc), timed = rows.filter(row => row.call), released = doc.crew.length - rows.length;
  const person = timed.find(row => row.id === who);
  const job = doc.jobId ? findJob(listJobs(localStorage), doc.jobId) : undefined;
  const place = [job?.venue, job?.location].filter(Boolean).join(", ");
  const show = doc.show.trim(), named = Boolean(show && doc.date);
  function calendar() {
    try {
      download(`${fileName(show, person ? person.name : "crew", "calls")}.ics`, calendarFile(doc, { id: person?.id, place }), "text/calendar;charset=utf-8");
      const missing = rows.length - timed.length;
      notify(`Calendar file downloaded${person ? ` for ${person.name}` : `: ${timed.length} calls`}.${!person && missing ? ` ${missing} without a call time left out.` : ""}`);
    } catch (error) { notify(errorText(error), true); }
  }
  return <div className="ops-scroll" data-web2-scroll role="region" aria-label="Crew call sheet" tabIndex={0}>
    {!named && <p className="ops-note">{!show ? "Name the show" : "Set the show date"} in Project first. <button type="button" onClick={() => open("document")}>Open Project</button></p>}
    <div className="ops-callsheet-actions">
      <button type="button" className="primary" disabled={!named || !rows.length} onClick={() => { if (sheet.current && !printableSheet(sheet.current, `${show} · Call sheet`)) notify("Allow a new tab to open the call sheet.", true); }}>Open printable call sheet</button>
      <label>Calendar for<select value={person ? who : ""} onChange={event => setWho(event.target.value)}><option value="">Everyone with a call time</option>{timed.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
      <button type="button" disabled={!named || !timed.length} onClick={calendar}>Download calendar file</button>
    </div>
    <article ref={sheet} className="ops-callsheet"><h2>{show || "Untitled show"}</h2>
      <p>Crew call sheet · {doc.date ? longDate(doc.date) : "Date not set"}</p>{place && <p>{place}</p>}
      {rows.length ? <table><thead><tr><th scope="col">Call</th><th scope="col">Name</th><th scope="col">Role</th><th scope="col">Contact</th><th scope="col">Release</th><th scope="col">Notes</th></tr></thead>
        <tbody>{rows.map(row => <tr key={row.id}><td>{clock(row.call) || "Not set"}</td><td>{row.name}</td><td>{row.role}</td><td>{row.contact}</td><td>{clock(row.release)}</td><td>{row.detail}</td></tr>)}</tbody></table>
        : <p>No crew on the call yet. Add people and call times in Crew.</p>}</article>
    <p className="ops-muted">{released > 0 && `${released} released left off. `}Times are venue time. The printed sheet shows contacts; the calendar file does not.{!place && " Link this show to a Front Office job to add its venue."}</p>
  </div>;
}
