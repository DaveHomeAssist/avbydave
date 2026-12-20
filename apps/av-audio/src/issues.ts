import { first, linkOf, list, record, severityOf, word, type IssueSource, type PackIssue, type Severity } from "../../shared/av-console/issues";
import { STORE } from "./model";

/* A channel carries three status words (input, patch, line check); the worst one decides. */
const CHANNEL_STATUS = [["inputStatus", "inputs"], ["patchStatus", "patch"], ["lineCheckStatus", "check"], ["status", "inputs"]] as const;

export function audioIssues(value: unknown): PackIssue[] {
  const doc = record(value); if (!doc) throw new Error("Not an Audio plan");
  const jobId = linkOf(doc);
  const channels = list(doc.channels).flatMap(row => {
    let found: { severity: Severity; status: string; panel: string } | null = null;
    for (const [field, panel] of CHANNEL_STATUS) {
      const severity = severityOf(row[field]);
      if (severity && (!found || (severity === "blocking" && found.severity !== "blocking"))) found = { severity, status: word(row[field], 40), panel };
    }
    if (!found) return [];
    const title = [word(row.channel) && `Ch ${word(row.channel)}`, word(row.source)].filter(Boolean).join(" ") || "Unnamed channel";
    return [{ recordId: word(row.id, 100), title, ...found, owner: word(row.tech) || undefined, detail: first(row.problem, row.notes), jobId }];
  });
  const speakers = list(doc.speakers).flatMap(row => {
    const severity = severityOf(row.status);
    return severity ? [{ recordId: word(row.id, 100), title: first(row.zone, row.speaker, "Unnamed speaker zone"), severity, status: word(row.status, 40), detail: word(row.notes), panel: "speakers", jobId }] : [];
  });
  return [...channels, ...speakers];
}
export const audioIssueSource: IssueSource = { key: STORE, read: audioIssues };
