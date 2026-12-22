import type { Pack, PackDef, PackHost } from '../../shared/av-console/pack';
import { LAB_DEFAULT_VIEWS, LAB_LIBRARY, LAB_QUICK } from './equipmentLabMeta';

export function placeholderEquipmentLabPack(host: PackHost, problem = false, text = 'Loading Equipment Lab…'): Pack {
  return {
    id: 'equipment-lab',
    label: 'Equipment Lab',
    title: 'Equipment Lab',
    summary: problem ? text : 'Loading equipment reference…',
    dirty: false,
    blocked: false,
    save: () => host.notify(text, problem),
    exportDoc: () => host.notify(text, problem),
    status: text,
    problem,
    notify: host.notify,
    recovery: { offer: null, restore: () => {}, discard: () => {}, errors: [] },
    render: () => ({ body: <p className="muted" role={problem ? 'alert' : 'status'}>{text}</p> }),
    quick: LAB_QUICK,
    library: LAB_LIBRARY,
    views: LAB_DEFAULT_VIEWS,
    storeViews: () => {},
  };
}

/* Shell identity only: library and default views stay in the entry bundle.
   The real pack hook mounts from EquipmentLabMount after a dynamic import. */
export const equipmentLabPackStub: PackDef = {
  id: 'equipment-lab',
  label: 'Equipment Lab',
  consoleId: 'equipment-lab',
  library: LAB_LIBRARY,
  defaultViews: LAB_DEFAULT_VIEWS,
  use: host => placeholderEquipmentLabPack(host),
};
