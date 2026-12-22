import { useMemo, useState } from "react";
import type { Issue, IssueIndex, Severity } from "../../shared/av-console/issues";
import { findJob, jobLabel, type JobList } from "../../shared/av-console/job";
import { STANDALONE_PACK } from "./standaloneIssues";

/* Combined issues (reconciliation D): derived rows open their source record.
   Standalone problems with no source row are logged here. */
const ANY = "";
const UNLINKED = "\u0000none";
export function IssuesPanel({ index, jobs, activeJobId, open, add, resolve, remove, writable }: {
  index: IssueIndex; jobs: JobList; activeJobId: string; open: (issue: Issue) => void;
  add: (input: { title: string; severity: Severity; detail: string; owner: string; jobId: string }) => void;
  resolve: (id: string) => void; remove: (id: string) => void; writable: boolean;
}) {
  const [pack, setPack] = useState(ANY);
  const [severity, setSeverity] = useState(ANY);
  const [job, setJob] = useState(ANY);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [owner, setOwner] = useState("");
  const [level, setLevel] = useState<Severity>("blocking");
  const [link, setLink] = useState(activeJobId);
  const packs = useMemo(() => Array.from(new Map(index.issues.map(issue => [issue.pack, issue.label]))), [index]);
  const linked = useMemo(() => Array.from(new Set(index.issues.flatMap(issue => issue.jobId ? [issue.jobId] : []))), [index]);
  const jobName = (id: string) => { const found = findJob(jobs, id); return found ? jobLabel(found) : "Removed job"; };
  const shown = index.issues.filter(issue => (!pack || issue.pack === pack) && (!severity || issue.severity === severity) && (!job || (job === UNLINKED ? !issue.jobId : issue.jobId === job)));
  const blocking = shown.filter(issue => issue.severity === "blocking").length;
  return <div className="suite-issues">
    <div className="suite-issues__filters">
      <label>Department<select aria-label="Department" value={pack} onChange={e => setPack(e.target.value)}><option value={ANY}>All departments</option>{packs.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      <label>Severity<select aria-label="Severity" value={severity} onChange={e => setSeverity(e.target.value)}><option value={ANY}>Blocking and watch</option><option value="blocking">Blocking</option><option value="watch">Watch</option></select></label>
      <label>Job<select aria-label="Job" value={job} onChange={e => setJob(e.target.value)}><option value={ANY}>All jobs</option>{linked.map(id => <option key={id} value={id}>{jobName(id)}{id === activeJobId ? " (active)" : ""}</option>)}<option value={UNLINKED}>Not linked to a job</option></select></label>
    </div>
    <form className="suite-issues__add" onSubmit={event => { event.preventDefault(); if (!title.trim() || !writable) return; add({ title, severity: level, detail: note, owner, jobId: link }); setTitle(""); setNote(""); setOwner(""); }}>
      <label>Standalone issue<input aria-label="Standalone issue title" maxLength={300} value={title} onChange={e => setTitle(e.target.value)} placeholder="Problem with no source row" disabled={!writable} /></label>
      <label>Severity<select aria-label="Standalone severity" value={level} onChange={e => setLevel(e.target.value as Severity)} disabled={!writable}><option value="blocking">Blocking</option><option value="watch">Watch</option></select></label>
      <label>Owner<input aria-label="Standalone owner" maxLength={120} value={owner} onChange={e => setOwner(e.target.value)} disabled={!writable} /></label>
      <label>Job<select aria-label="Standalone job" value={link} onChange={e => setLink(e.target.value)} disabled={!writable}><option value="">Not linked to a job</option>{jobs.jobs.map(row => <option key={row.id} value={row.id}>{jobLabel(row)}</option>)}</select></label>
      <label className="suite-issues__detail">Detail<input aria-label="Standalone detail" maxLength={300} value={note} onChange={e => setNote(e.target.value)} disabled={!writable} /></label>
      <button type="submit" className="primary" disabled={!writable || !title.trim()}>Add issue</button>
    </form>
    <p className="suite-issues__count" role="status">{shown.length === 0 ? (index.issues.length ? "No issues match these filters." : "No open issues.") : `${shown.length} ${shown.length === 1 ? "issue" : "issues"} · ${blocking} blocking · ${shown.length - blocking} watch`}</p>
    {index.notices.map(text => <p key={text} className="suite-issues__notice" role="alert">{text}</p>)}
    <div className="suite-issues__list" data-web2-scroll tabIndex={0} role="region" aria-label="All issues">
      {shown.map(issue => {
        const standalone = issue.pack === STANDALONE_PACK;
        const body = <>
          <strong>{issue.title}</strong>
          <span>{[issue.label, issue.severity === "blocking" ? "Blocking" : "Watch", issue.status, issue.owner, issue.jobId && jobName(issue.jobId)].filter(Boolean).join(" · ")}</span>
          {issue.detail && <small>{issue.detail}</small>}
        </>;
        return standalone ? <div className="suite-issue suite-issue--standalone" data-severity={issue.severity} data-standalone={issue.recordId} key={`${issue.pack}:${issue.panel}:${issue.recordId}`}>
          {body}
          <span className="suite-issue__actions"><button type="button" onClick={() => resolve(issue.recordId)}>Resolve</button><button type="button" onClick={() => remove(issue.recordId)}>Remove</button></span>
        </div> : <button type="button" className="suite-issue" data-severity={issue.severity} key={`${issue.pack}:${issue.panel}:${issue.recordId}`} onClick={() => open(issue)}>{body}</button>;
      })}
    </div>
    <p className="suite-issues__foot">Saved-plan issues are fixed on their own row. Standalone issues stay in this panel until you resolve or remove them.</p>
  </div>;
}
