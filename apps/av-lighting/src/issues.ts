import { KEY } from '../../../av-lighting/model.mjs';
import { linkOf, list, record, severityOf, word, type IssueSource, type PackIssue } from '../../shared/av-console/issues';

export function lightingIssues(value: unknown): PackIssue[] {
  const doc = record(value); if (!doc) throw new Error('Not a Lighting plan');
  const jobId = linkOf(doc);
  return list(doc.items).flatMap(row => {
    const severity = severityOf(row.status);
    const title = [word(row.unit) && `Unit ${word(row.unit)}`, word(row.fixture)].filter(Boolean).join(' ') || 'Unnamed fixture';
    return severity ? [{ recordId: word(row.id, 100), title, severity, status: word(row.status, 40), detail: word(row.notes), panel: 'fixtures', jobId }] : [];
  });
}
export const lightingIssueSource: IssueSource = { key: KEY, read: lightingIssues };
