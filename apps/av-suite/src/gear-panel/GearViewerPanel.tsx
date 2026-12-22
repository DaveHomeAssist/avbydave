import { useEffect, useRef, useState } from 'react';
import { mountGearPanel, ION_VIEWER_ORIGIN, type GearPanelHost } from './panel-host';
import { EQUIPMENT, SMARTFADE, readState, stateKey, storeState } from './state';
import type { Gear } from './meta';
import './panel-host.css';

export type { Gear };
export { GEAR_PANELS, gearHref } from './meta';

export function GearViewerPanel({ viewId, panelId, gear, theme }: { viewId: string; panelId: string; gear: Gear; theme: string }) {
  const node = useRef<HTMLDivElement>(null), host = useRef<GearPanelHost | undefined>(undefined);
  const currentTheme = useRef(theme); currentTheme.current = theme;
  const [storageProblem, setStorageProblem] = useState(false);
  const [mountError, setMountError] = useState('');
  useEffect(() => {
    if (!node.current) return;
    setMountError('');
    const equipment = gear.startsWith('smartfade1248') ? SMARTFADE : EQUIPMENT;
    const key = stateKey(viewId, panelId, equipment);
    let saved;
    try { saved = readState(localStorage, key, equipment); } catch { /* Restricted browser storage. */ }
    let panel: GearPanelHost;
    try { panel = mountGearPanel({ src: gear.startsWith('smartfade1248') ? `${ION_VIEWER_ORIGIN}/?gear=smartfade1248` : undefined, workspaceView: viewId, panelInstanceId: panelId, container: node.current, initialState: saved || { version: 1, equipment, assembly: gear === 'ion' || gear === 'wing' ? gear : 'smartfade1248', selected: gear.startsWith('smartfade1248') ? 'sf1248.fader.01' : gear === 'wing' ? 'wing-upper-01-fader' : 'ion-about', inspector: false }, theme: currentTheme.current,
      onState: state => { let ok = false; try { ok = storeState(localStorage, key, state); } catch { /* reported below */ } setStorageProblem(!ok); },
    }); } catch {
      // The viewer could not start in this browser; the rest of the console keeps working.
      setMountError('The 3D viewer could not start in this browser. Open the full viewer instead.');
      return;
    }
    host.current = panel;
    return () => { panel.dispose(); host.current = undefined; };
  }, [viewId, panelId, gear]);
  useEffect(() => { host.current?.setTheme(theme); }, [theme]);
  return <div className="suite-gear-panel"><div className="gear-panel-mount" ref={node} />{mountError && <p role="alert" className="gear-panel-error">{mountError}</p>}{storageProblem && <p role="status">View changes are available for this visit; browser storage is unavailable.</p>}</div>;
}
