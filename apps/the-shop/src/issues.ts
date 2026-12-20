import { KEY } from '../../../the-shop/model.mjs';
import { first, linkOf, list, record, severityOf, word, type IssueSource, type PackIssue } from '../../shared/av-console/issues';

/* A held item blocks. An item with a blocker note that is not on hold is worth watching. */
export function shopIssues(value: unknown): PackIssue[] {
  const doc = record(value); if (!doc) throw new Error('Not a Shop plan');
  const jobId = linkOf(doc);
  return list(doc.items).flatMap(row => {
    const severity = severityOf(row.status) || (word(row.blocker) && row.status !== 'ready' ? 'watch' as const : null);
    return severity ? [{ recordId: word(row.id, 100), title: word(row.title) || 'Unnamed item', severity, status: word(row.status, 40), owner: word(row.owner) || undefined, detail: first(row.blocker, row.notes), panel: 'worklist', jobId }] : [];
  });
}
export const shopIssueSource: IssueSource = { key: KEY, read: shopIssues };
