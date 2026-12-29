import type { PrintSheet } from '../../shared/av-console/printSheet';
import { issueFor, type Kind } from '../../../infrastructure/model.mjs';
import type { Plan } from './model';

export function printDoc(plan: Plan): PrintSheet {
  const of = (kind: Kind) => plan.records.filter(row => row.type === kind);
  const issue = (row: Plan['records'][number]) => issueFor(row, plan.records);
  return { department: 'Power, Network & Cable', title: plan.name, sections: [
    { heading: 'Power', columns: ['Circuit', 'Location', 'Capacity (A)', 'Draw (A)', 'Status', 'Issue'], rows: of('power').map(row => [row.name, row.location, row.capacity, row.draw, row.status, issue(row)]) },
    { heading: 'Network', columns: ['Device', 'Location', 'IP address', 'VLAN', 'Status', 'Issue'], rows: of('network').map(row => [row.name, row.location, row.ip, row.vlan, row.status, issue(row)]) },
    { heading: 'Cable', columns: ['Cable', 'Location', 'From', 'To', 'Status', 'Issue'], rows: of('cable').map(row => [row.name, row.location, row.source, row.destination, row.status, issue(row)]) },
  ] };
}
