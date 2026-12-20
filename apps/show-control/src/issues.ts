import { STORE } from '../../../show-control/model.mjs';
import { linkOf, list, record, severityOf, word, type IssueSource, type PackIssue } from '../../shared/av-console/issues';

export function showControlIssues(value: unknown): PackIssue[] {
  const doc = record(value); if (!doc) throw new Error('Not a Show Control run');
  const jobId = linkOf(doc);
  const held: PackIssue[] = doc.held === true ? [{ recordId: 'run', title: 'Show is on hold', severity: 'blocking', status: 'hold', detail: 'Resume before the next Go.', panel: 'deck', jobId }] : [];
  return [...held, ...list(doc.cues).flatMap(row => {
    const severity = severityOf(row.status);
    const title = [word(row.number) && `Cue ${word(row.number)}`, word(row.action, 120)].filter(Boolean).join(' ') || 'Unnamed cue';
    return severity ? [{ recordId: word(row.id, 100), title, severity, status: word(row.status, 40), owner: word(row.owner) || undefined, detail: word(row.notes), panel: 'cues', jobId }] : [];
  })];
}
export const showControlIssueSource: IssueSource = { key: STORE, read: showControlIssues };
