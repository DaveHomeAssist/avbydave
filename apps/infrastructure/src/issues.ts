import { KEY, issueFor, type RecordRow } from '../../../infrastructure/model.mjs';
import { linkOf, list, record, word, type IssueSource, type PackIssue } from '../../shared/av-console/issues';

/* Uses the same rule as the Infrastructure Issues panel (issueFor), so both lists always agree. */
export function infrastructureIssues(value: unknown): PackIssue[] {
  const doc = record(value); if (!doc) throw new Error('Not an Infrastructure plan');
  const jobId = linkOf(doc);
  const rows = list(doc.records).filter(row => ['power', 'network', 'cable'].includes(word(row.type))) as unknown as RecordRow[];
  return rows.flatMap(row => {
    const detail = issueFor(row, rows);
    return detail ? [{ recordId: word(row.id, 100), title: word(row.name) || 'Unnamed record', severity: 'blocking' as const, status: word(row.status, 40), detail, panel: row.type, jobId }] : [];
  });
}
export const infrastructureIssueSource: IssueSource = { key: KEY, read: infrastructureIssues };
