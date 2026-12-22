/* One list of every open problem across the console (reconciliation D).
   A derived index: each application keeps flagging problems on its own rows,
   in its own words, and exposes a pure mapper from its saved document. The
   shell reads the saved documents and lists what the mappers return. Nothing
   here writes, and there is no second copy of an issue to drift. */
export type Severity = "blocking" | "watch";
export type PackIssue = {
  recordId: string;
  title: string;
  severity: Severity;
  /* The source row's own status word, shown as written. */
  status: string;
  owner?: string;
  detail?: string;
  /* Short type of the pack panel that holds the source row. */
  panel: string;
  jobId?: string;
};
export type IssueSource = { key: string; read: (doc: unknown) => PackIssue[] };
export type Issue = PackIssue & { pack: string; label: string };
export type IssueIndex = { issues: Issue[]; notices: string[] };

const BLOCKING = new Set(["issue", "problem", "blocked", "hold", "held", "missing", "failed"]);
const WATCH = new Set(["watch", "waiting"]);
/* Blocking: issue, problem, blocked, hold. Watch: watch, waiting. Anything else is not an issue. */
export function severityOf(status: unknown): Severity | null {
  const word = typeof status === "string" ? status.trim().toLowerCase() : "";
  return BLOCKING.has(word) ? "blocking" : WATCH.has(word) ? "watch" : null;
}

export type Row = Record<string, unknown>;
export const record = (value: unknown): Row | null => value && typeof value === "object" && !Array.isArray(value) ? value as Row : null;
export const list = (value: unknown): Row[] => Array.isArray(value) ? value.flatMap(item => { const row = record(item); return row ? [row] : []; }) : [];
export const word = (value: unknown, max = 300) => typeof value === "string" ? value.trim().slice(0, max) : "";
/* First non-empty text among the candidates. */
export const first = (...values: unknown[]) => { for (const value of values) { const text = word(value); if (text) return text; } return ""; };
export const linkOf = (doc: Row | null) => { const id = word(doc?.jobId, 100); return id || undefined; };

type Source = { id: string; label: string; issues?: IssueSource };
/* Every saved document is read on its own: one unreadable plan is named in a
   notice and never hides the others. */
export function collectIssues(storage: Pick<Storage, "getItem">, sources: Source[]): IssueIndex {
  const issues: Issue[] = [], notices: string[] = [];
  for (const source of sources) {
    if (!source.issues) continue;
    let raw: string | null;
    try { raw = storage.getItem(source.issues.key); } catch { notices.push("Browser storage is unavailable, so saved plans cannot be checked."); break; }
    if (raw === null) continue;
    try {
      const doc: unknown = JSON.parse(raw);
      for (const issue of source.issues.read(doc)) issues.push({ ...issue, pack: source.id, label: source.label });
    } catch { notices.push(`The saved ${source.label} plan is unreadable, so its issues are not listed.`); }
  }
  const rank = (issue: Issue) => issue.severity === "blocking" ? 0 : 1;
  return { issues: issues.sort((a, b) => rank(a) - rank(b)), notices };
}

/* Open-issue counts keyed by Rail identity (`console:<id>`). */
export function railIssueCounts(issues: Issue[], packs: { id: string; consoleId: string }[]): Record<string, number> {
  const byPack = new Map(packs.map(pack => [pack.id, pack.consoleId]));
  const counts: Record<string, number> = {};
  for (const issue of issues) {
    const consoleId = byPack.get(issue.pack);
    if (!consoleId) continue;
    const ref = `console:${consoleId}`;
    counts[ref] = (counts[ref] || 0) + 1;
  }
  return counts;
}
