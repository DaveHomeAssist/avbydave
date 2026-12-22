import type { PanelDef, View } from '../../shared/av-console/layout';

/* Lightweight Equipment Lab panel metadata for the /av/ shell. The catalog,
   model definitions and pack runtime load only when Equipment Lab opens. */
export const LAB_ENTRY_COUNT = 46;
export const LAB_LIBRARY: PanelDef[] = [
  { type: 'library', name: 'Equipment library', group: 'Utilities', description: `Search all ${LAB_ENTRY_COUNT} equipment and accessory entries.`, minW: 3, minH: 3, lit: true },
  { type: 'inspector', name: 'Model inspector', group: 'Utilities', description: 'Inspect geometry and select individual controls.', minW: 4, minH: 4 },
  { type: 'practice', name: 'Equipment practice', group: 'Utilities', description: 'Open the selected equipment practice and operating reference.', minW: 3, minH: 3 },
  { type: 'reference', name: 'Equipment reference', group: 'Utilities', description: 'Review model scope, provenance and downloadable packages.', minW: 3, minH: 3 },
];
export const LAB_DEFAULT_VIEWS: View[] = [
  { id: 'browse', name: 'Library', panels: [
    { id: 'library', type: 'library', x: 0, y: 0, w: 4, h: 8 },
    { id: 'inspector', type: 'inspector', x: 4, y: 0, w: 8, h: 8 },
  ] },
  { id: 'practice', name: 'Practice', panels: [{ id: 'practice', type: 'practice', x: 0, y: 0, w: 12, h: 8 }] },
  { id: 'reference', name: 'Reference', panels: [{ id: 'reference', type: 'reference', x: 0, y: 0, w: 12, h: 8 }] },
];
export const LAB_QUICK = LAB_LIBRARY.map(panel => ({ type: panel.type, label: ({ library: 'Library', inspector: 'Inspect', practice: 'Practice', reference: 'Reference' } as Record<string, string>)[panel.type] }));
