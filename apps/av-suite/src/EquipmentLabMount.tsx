import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react';
import type { Pack, PackDef, PackHost } from '../../shared/av-console/pack';
import { placeholderEquipmentLabPack } from './equipmentLabStub';

export function urlNeedsEquipmentLab(search = typeof location === 'undefined' ? '' : location.search) {
  return new URLSearchParams(search).get('app') === 'equipment-lab';
}

export function panelsNeedEquipmentLab(panels: { type: string }[], activeApp: string) {
  return activeApp === 'equipment-lab' || panels.some(panel => panel.type.startsWith('equipment-lab:'));
}

export function EquipmentLabMount({ host, packRef, onChange }: { host: PackHost; packRef: MutableRefObject<Pack | null>; onChange: (stamp: string) => void }) {
  const [usePack, setUsePack] = useState<PackDef['use'] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    import('./loadEquipmentLab').then(mod => { if (live) setUsePack(() => mod.equipmentLabPack.use); }).catch(() => { if (live) setError('Equipment Lab could not load. Reload this page to try again.'); });
    return () => { live = false; };
  }, []);
  useEffect(() => { if (error) { packRef.current = placeholderEquipmentLabPack(host, true, error); onChange(error); } }, [error, host, onChange, packRef]);
  if (error || !usePack) {
    packRef.current = placeholderEquipmentLabPack(host, Boolean(error), error || undefined);
    return null;
  }
  return <LiveEquipmentLab host={host} usePack={usePack} packRef={packRef} onChange={onChange} />;
}

/* choose() writes equipment, component and state into the query string. Those
   fields change when the operator picks another control on the same device,
   even when title and status text stay the same. */
function packStamp(pack: Pack) {
  const search = typeof location === 'undefined' ? '' : location.search;
  return `${pack.title}\0${pack.summary}\0${pack.status}\0${pack.problem ? 1 : 0}\0${pack.dirty ? 1 : 0}\0${pack.blocked ? 1 : 0}\0${search}\0${pack.views.map(view => view.id).join(',')}`;
}

function LiveEquipmentLab({ host, usePack, packRef, onChange }: { host: PackHost; usePack: PackDef['use']; packRef: MutableRefObject<Pack | null>; onChange: (stamp: string) => void }) {
  const pack = usePack(host);
  packRef.current = pack;
  const stamp = packStamp(pack);
  const last = useRef('');
  useLayoutEffect(() => {
    if (last.current === stamp) return;
    last.current = stamp;
    onChange(stamp);
  }, [stamp, onChange]);
  return <>{pack.dialogs}</>;
}
