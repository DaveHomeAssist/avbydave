import { first, linkOf, list, record, severityOf, word, type IssueSource, type PackIssue } from "../../shared/av-console/issues";
import { STORE } from "./model";

const GROUPS = [
  { field: "routes", panel: "patch", title: (row: Record<string, unknown>) => first(row.route, [word(row.source), word(row.destination)].filter(Boolean).join(" → "), "Unnamed route") },
  { field: "displays", panel: "displays", title: (row: Record<string, unknown>) => first(row.display, row.screen, "Unnamed display") },
  { field: "shots", panel: "cameras", title: (row: Record<string, unknown>) => first([word(row.number), word(row.subject)].filter(Boolean).join(" "), row.camera, "Unnamed shot") },
  { field: "cues", panel: "playback", title: (row: Record<string, unknown>) => first(row.cue, row.file, "Unnamed cue") },
] as const;

export function videoIssues(value: unknown): PackIssue[] {
  const doc = record(value); if (!doc) throw new Error("Not a Video plan");
  const jobId = linkOf(doc);
  return GROUPS.flatMap(group => list(doc[group.field]).flatMap(row => {
    const severity = severityOf(row.status);
    return severity ? [{ recordId: word(row.id, 100), title: group.title(row), severity, status: word(row.status, 40), detail: word(row.notes), panel: group.panel, jobId }] : [];
  }));
}
export const videoIssueSource: IssueSource = { key: STORE, read: videoIssues };
