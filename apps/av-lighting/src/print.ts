import type { PrintSheet } from '../../shared/av-console/printSheet';
import { conflicts } from '../../../av-lighting/model.mjs';
import type { Plan } from './model';

export function printDoc(plan: Plan): PrintSheet {
  const clashes = conflicts(plan);
  return { department: 'Lighting', title: plan.meta.showName, facts: [['Venue', plan.meta.venue], ['Lead', plan.meta.lead], ['Address conflicts', clashes.size || '']], sections: [
    { heading: 'Fixtures', columns: ['Unit', 'Fixture', 'Position', 'Mode', 'Universe', 'Address', 'Footprint', 'Channel', 'Dimmer', 'Color', 'Focus', 'Status', 'Notes'], rows: plan.items.map(row => [row.unit, row.fixture, row.position, row.mode, row.universe, row.address, row.footprint, row.channel, row.dimmer, row.color, row.focus, row.status, row.notes]) },
  ] };
}
