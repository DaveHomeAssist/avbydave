import type { PanelDef } from '../../../shared/av-console/layout';

export type Gear = 'ion' | 'wing' | 'smartfade1248' | 'smartfade1248-second';
export const ION_VIEWER_ORIGIN = '/equipment-lab/viewers/ion';
export const GEAR_PANELS: PanelDef[] = [
  { type: 'gear:ion', key: 'ion', name: 'ETC Ion · 3D', app: 'Equipment Lab', group: 'Utilities', description: 'Original Ion console with selectable controls and an internal inspector. Requires access to Ion Workbench.', minW: 5, minH: 5, chooser: false },
  { type: 'gear:smartfade1248', key: 'smartfade1248', name: 'SmartFade 1248 (3D, prototype)', app: 'Equipment Lab', group: 'Utilities', description: '28 physical sliders and separately inspectable keys. Rear layout and travel are provisional; no practice output.', minW: 5, minH: 5 },
  { type: 'gear:smartfade1248-second', key: 'smartfade1248-second', name: 'ETC SmartFade 1248 · Second instance', app: 'Equipment Lab', group: 'Utilities', description: 'An independent copy of the same prototype model, with its own selection and physical positions. No show patch is assigned.', minW: 5, minH: 5, chooser: false },
  { type: 'gear:wing', key: 'wing', name: 'Universal 2×20 · 3D', app: 'Equipment Lab', group: 'Utilities', description: '40 physical faders in four banks of ten, with local practice levels.', minW: 5, minH: 5 },
];
export const gearHref = (gear: string) => gear.startsWith('smartfade1248') ? `${ION_VIEWER_ORIGIN}/?gear=smartfade1248#sf1248.fader.01` : `${ION_VIEWER_ORIGIN}/#${gear === 'wing' ? 'wing-upper-01-fader' : 'ion-about'}`;
export const isGear = (value: string): value is Gear => value === 'ion' || value === 'wing' || value === 'smartfade1248' || value === 'smartfade1248-second';
