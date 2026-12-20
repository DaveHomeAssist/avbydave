import { KEY } from '../../../front-office/model.mjs';
import { first, list, record, severityOf, word, type IssueSource, type PackIssue } from '../../shared/av-console/issues';

/* Advance asks imported with a job keep their own status; an ask marked issue belongs to that job. */
export function frontOfficeIssues(value: unknown): PackIssue[] {
  const doc = record(value); if (!doc) throw new Error('Not a Front Office document');
  return list(doc.jobs).flatMap(job => {
    const raw = record(job.sourceAdvance)?.raw;
    if (typeof raw !== 'string') return [];
    let advance: unknown;
    try { advance = JSON.parse(raw); } catch { return []; }
    return list(record(advance)?.items).flatMap(row => {
      const severity = severityOf(row.status);
      return severity ? [{ recordId: `${word(job.id, 100)}:${word(row.id, 100)}`, title: `${word(job.name) || 'Unnamed job'}: ${word(row.ask) || 'Advance ask'}`, severity, status: word(row.status, 40), owner: word(row.owner) || undefined, detail: first(row.details, row.notes), panel: 'jobs', jobId: word(job.id, 100) || undefined }] : [];
    });
  });
}
export const frontOfficeIssueSource: IssueSource = { key: KEY, read: frontOfficeIssues };
