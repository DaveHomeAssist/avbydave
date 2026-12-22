import { word, type Issue, type Severity } from "../../shared/av-console/issues";

/* Problems with no source row. The All issues panel is the only writer.
   Derived pack issues stay on their own saved plans. */
export const STANDALONE_KEY = "sbd.avSuite.issues.v1";
export const STANDALONE_PACK = "suite";
export const STANDALONE_LABEL = "Standalone";
export const STANDALONE_PANEL = "issues";
const VERSION = 1;
const MAX_ITEMS = 200;

export type StandaloneIssue = {
  id: string;
  title: string;
  severity: Severity;
  status: string;
  owner?: string;
  detail?: string;
  jobId?: string;
  resolved?: boolean;
};
export type StandaloneLog = { version: 1; items: StandaloneIssue[] };
export type StandaloneRead = { log: StandaloneLog; raw: string | null; notice?: string; writable: boolean };

const empty = (): StandaloneLog => ({ version: VERSION, items: [] });
const severityOf = (value: unknown): Severity | null => value === "blocking" || value === "watch" ? value : null;

function cleanItem(value: unknown): StandaloneIssue | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const id = word(row.id, 100), title = word(row.title, 300), severity = severityOf(row.severity);
  if (!id || !title || !severity) return null;
  const item: StandaloneIssue = { id, title, severity, status: word(row.status, 40) || (severity === "blocking" ? "issue" : "watch") };
  const owner = word(row.owner, 120), detail = word(row.detail, 300), jobId = word(row.jobId, 100);
  if (owner) item.owner = owner;
  if (detail) item.detail = detail;
  if (jobId) item.jobId = jobId;
  if (row.resolved === true) item.resolved = true;
  return item;
}

export function parseStandalone(raw: string | null): StandaloneRead {
  if (raw === null) return { log: empty(), raw, writable: true };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("shape");
    const doc = parsed as Record<string, unknown>;
    if (doc.version !== VERSION) return { log: empty(), raw, notice: "The standalone issue log uses an unsupported version, so it was left unchanged.", writable: false };
    if (!Array.isArray(doc.items)) throw new Error("items");
    const items = doc.items.flatMap(item => { const clean = cleanItem(item); return clean ? [clean] : []; }).slice(0, MAX_ITEMS);
    const dropped = doc.items.length - items.length;
    return { log: { version: VERSION, items }, raw, writable: true, notice: dropped ? "Some standalone issues could not be read and were left out of the list." : undefined };
  } catch {
    return { log: empty(), raw, notice: "The standalone issue log is unreadable, so those problems are not listed.", writable: false };
  }
}

export function readStandalone(storage: Pick<Storage, "getItem">): StandaloneRead {
  try { return parseStandalone(storage.getItem(STANDALONE_KEY)); }
  catch { return { log: empty(), raw: null, notice: "Browser storage is unavailable, so standalone issues cannot be read.", writable: false }; }
}

export function writeStandalone(storage: Pick<Storage, "getItem" | "setItem">, log: StandaloneLog, previous: string | null): string {
  const current = storage.getItem(STANDALONE_KEY);
  if (current !== previous) throw new Error("The standalone issue log changed in another tab. Reload to review it.");
  const payload: StandaloneLog = { version: VERSION, items: log.items.slice(0, MAX_ITEMS).flatMap(item => { const clean = cleanItem(item); return clean ? [clean] : []; }) };
  const raw = JSON.stringify(payload);
  storage.setItem(STANDALONE_KEY, raw);
  if (storage.getItem(STANDALONE_KEY) !== raw) throw new Error("The standalone issue log could not be verified after saving.");
  return raw;
}

export function standaloneIssues(log: StandaloneLog): Issue[] {
  return log.items.filter(item => !item.resolved).map(item => ({
    recordId: item.id, title: item.title, severity: item.severity, status: item.status,
    owner: item.owner, detail: item.detail, panel: STANDALONE_PANEL, jobId: item.jobId,
    pack: STANDALONE_PACK, label: STANDALONE_LABEL,
  }));
}

export function addStandalone(log: StandaloneLog, input: { title: string; severity: Severity; owner?: string; detail?: string; jobId?: string }): StandaloneLog {
  const title = word(input.title, 300);
  if (!title) throw new Error("A standalone issue needs a title.");
  const kept = log.items.length >= MAX_ITEMS ? log.items.filter(item => !item.resolved) : log.items;
  if (kept.length >= MAX_ITEMS) throw new Error("The standalone issue log already has 200 open items. Remove one before adding another.");
  const item = cleanItem({ id: crypto.randomUUID(), title, severity: input.severity, status: input.severity === "blocking" ? "issue" : "watch", owner: input.owner, detail: input.detail, jobId: input.jobId });
  if (!item) throw new Error("A standalone issue needs a title.");
  return { version: VERSION, items: [item, ...kept] };
}

export function resolveStandalone(log: StandaloneLog, id: string): StandaloneLog {
  return { version: VERSION, items: log.items.map(item => item.id === id ? { ...item, resolved: true } : item) };
}

export function removeStandalone(log: StandaloneLog, id: string): StandaloneLog {
  return { version: VERSION, items: log.items.filter(item => item.id !== id) };
}

export function mergeIssueLists(derived: Issue[], standalone: Issue[]): Issue[] {
  const rank = (issue: Issue) => issue.severity === "blocking" ? 0 : 1;
  return [...derived, ...standalone].sort((a, b) => rank(a) - rank(b));
}
