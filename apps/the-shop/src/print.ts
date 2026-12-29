import type { PrintSheet } from '../../shared/av-console/printSheet';
import { PHASES } from '../../../the-shop/model.mjs';
import type { Plan } from './model';

const names: Record<string, string> = { prep: 'Prep', pack: 'Pack', 'load in': 'Load in', strike: 'Strike' };
export function printDoc(plan: Plan): PrintSheet {
  return { department: 'The Shop', title: plan.name, sections: PHASES.map(phase => (
    { heading: names[phase] ?? phase, columns: ['Item', 'Case', 'Department', 'Requested', 'Packed', 'Owner', 'Location', 'Destination', 'Status', 'Blocker', 'Notes'], rows: plan.items.filter(item => item.phase === phase).map(item => [item.title, item.caseId, item.department, item.requestedQty, item.packedQty, item.owner, item.location, item.destination, item.status, item.blocker, item.notes]) }
  )) };
}
