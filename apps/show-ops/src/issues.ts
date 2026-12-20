import { KEY } from "../../../show-ops/model.mjs";
import { first, linkOf, list, record, severityOf, word, type IssueSource, type PackIssue } from "../../shared/av-console/issues";

/* Rooms block when marked Blocked. A task blocks while it is open and carries a blocker note. */
export function showOpsIssues(value: unknown): PackIssue[] {
  const doc = record(value); if (!doc) throw new Error("Not a Show Ops document");
  const jobId = linkOf(doc);
  const rooms = list(doc.rooms).flatMap(row => {
    const severity = severityOf(row.status);
    return severity ? [{ recordId: word(row.id, 100), title: word(row.name) || "Unnamed room", severity, status: word(row.status, 40), detail: word(row.detail), panel: "rooms", jobId }] : [];
  });
  const tasks = list(doc.tasks).flatMap(row => {
    const severity = severityOf(row.status) || (word(row.blocker) && row.status !== "Done" ? "blocking" as const : null);
    return severity ? [{ recordId: word(row.id, 100), title: word(row.name) || "Unnamed task", severity, status: word(row.status, 40), detail: first(row.blocker, row.detail), panel: "tasks", jobId }] : [];
  });
  const crew = list(doc.crew).flatMap(row => {
    const severity = severityOf(row.status);
    return severity ? [{ recordId: word(row.id, 100), title: word(row.name) || "Unnamed crew member", severity, status: word(row.status, 40), detail: word(row.detail), panel: "crew", jobId }] : [];
  });
  return [...rooms, ...tasks, ...crew];
}
export const showOpsIssueSource: IssueSource = { key: KEY, read: showOpsIssues };
