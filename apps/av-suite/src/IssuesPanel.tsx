import { useMemo, useState } from "react";
import type { Issue, IssueIndex } from "../../shared/av-console/issues";
import { findJob, jobLabel, type JobList } from "../../shared/av-console/job";

/* Combined issues (reconciliation D): a read-only list derived from saved plans.
   An issue is fixed on its own row in its own application; this panel only finds it. */
const ANY = "";
const UNLINKED = "\u0000none";
export function IssuesPanel({ index, jobs, activeJobId, open }: { index: IssueIndex; jobs: JobList; activeJobId: string; open: (issue: Issue) => void }) {
  const [pack, setPack] = useState(ANY);
  const [severity, setSeverity] = useState(ANY);
  const [job, setJob] = useState(ANY);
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
    <p className="suite-issues__count" role="status">{shown.length === 0 ? (index.issues.length ? "No issues match these filters." : "No open issues in saved plans.") : `${shown.length} ${shown.length === 1 ? "issue" : "issues"} · ${blocking} blocking · ${shown.length - blocking} watch`}</p>
    {index.notices.map(text => <p key={text} className="suite-issues__notice" role="alert">{text}</p>)}
    <div className="suite-issues__list" data-web2-scroll tabIndex={0} role="region" aria-label="All issues">
      {shown.map(issue => <button type="button" className="suite-issue" data-severity={issue.severity} key={`${issue.pack}:${issue.panel}:${issue.recordId}`} onClick={() => open(issue)}>
        <strong>{issue.title}</strong>
        <span>{[issue.label, issue.severity === "blocking" ? "Blocking" : "Watch", issue.status, issue.owner, issue.jobId && jobName(issue.jobId)].filter(Boolean).join(" · ")}</span>
        {issue.detail && <small>{issue.detail}</small>}
      </button>)}
    </div>
    <p className="suite-issues__foot">Read from saved plans. Save a plan to see its latest rows here. Fix an issue on its own row.</p>
  </div>;
}
