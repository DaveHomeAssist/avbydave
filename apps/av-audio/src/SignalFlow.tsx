import { useEffect, useRef, useState } from "react";
import { Handle, MarkerType, Position, type Node, type NodeProps } from "@xyflow/react";
import { connectionProblem, deviceConnectionProblem, emptyFlow, KINDS, LEVELS, newConnection, newDevice, poweredTemplate, traceFlow, type AudioFlow, type Connection, type Device } from "./flow";
import { routeCables } from "../../shared/av-console/flow/routing";
import { FlowSurface, type CableEdgeType } from "../../shared/av-console/flow/FlowSurface";
import "./flow.css";

const NODE_W = 260, NODE_H = 126;
const STAGES = ["SOURCE", "PROCESSING / DISTRIBUTION", "POWER AMPLIFICATION", "LOUDSPEAKERS"];
const COLOR = { line: "var(--flow-line)", speaker: "var(--flow-speaker)", unknown: "var(--av-text-2)" } as const;

// Devices sit in fixed stage columns, so the diagram is not arranged by hand and no position is saved.
// The card is the trace control; the two ports start and finish a dragged connection.
type DeviceCard = Node<{ device: Device; dim: boolean; traced: boolean; onTrace: () => void }, "device">;
type StageLabel = Node<{ label: string }, "stage">;
type FlowNode = DeviceCard | StageLabel;
function DeviceNode({ data }: NodeProps<DeviceCard>) {
  const { device: d, dim, traced, onTrace } = data;
  return <div className={`audio-flow-node ${dim ? "audio-flow-dim" : ""} ${traced ? "is-selected" : ""}`} role="button" tabIndex={0} aria-label={`Trace ${d.name}`} aria-pressed={traced}
    title={`${d.name} — ${KINDS[d.kind]} — ${d.confirmed ? "Confirmed" : "Unconfirmed"} — Quantity: ${d.quantity || "unconfirmed"}. ${d.notes}`}
    onClick={onTrace} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onTrace(); } }}>
    <Handle type="target" id="in" position={Position.Left} style={{ top: 45 }} isConnectableStart={false} />
    <small className="node-kind">{KINDS[d.kind]}</small><strong className="node-name">{d.name}</strong>
    <span>{d.confirmed ? "Confirmed device" : "UNCONFIRMED device"}</span>
    <span>{d.kind === "powered" ? "LINE IN · built-in amp" : d.kind === "amp" ? "LINE IN → SPEAKER OUT" : d.kind === "passive" ? "SPEAKER IN" : "Ports: see Connections"}</span>
    <span>Qty: {d.quantity || "unconfirmed"}</span>
    <Handle type="source" id="out" position={Position.Right} style={{ top: 45 }} isConnectableEnd={false} />
  </div>;
}
const StageNode = ({ data }: NodeProps<StageLabel>) => <div className="audio-flow-stage">{data.label}</div>;
const nodeTypes = { device: DeviceNode, stage: StageNode };

type Props = { value?: AudioFlow; onChange: (flow: AudioFlow) => void };
export function SignalFlow({ value, onChange }: Props) {
  const flow = value || emptyFlow();
  const [selected, setSelected] = useState("");
  const [mode, setMode] = useState<"diagram" | "routes" | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const observer = new ResizeObserver(entries => setCompact(entries[0].contentRect.width < 680));
    if (root.current) observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  const display = mode || (compact ? "routes" : "diagram");
  const [device, setDevice] = useState<Device | null>(null);
  const [wire, setWire] = useState<Connection | null>(null);
  const [error, setError] = useState("");
  const [starter, setStarter] = useState(false);
  const trace = traceFlow(flow, selected);
  const selectedDevice = flow.devices.find(d => d.id === selected);
  const positions = new Map<string, { x: number; y: number }>();
  const stages = [["mixer"], ["crossover", "unknown"], ["amp"], ["powered", "passive"]];
  stages.forEach((kinds, stage) => flow.devices.filter(d => kinds.includes(d.kind)).forEach((d, i) => positions.set(d.id, { x: 24 + stage * 340, y: 40 + i * 138 + (stage === 0 || stage === 1 ? 98 : stage === 2 ? 276 : 0) })));
  // Wire ends spread down each device edge; the shared router bends each wire around the device boxes.
  const ends = new Map<string, { id: string; target: string; start: { x: number; y: number }; end: { x: number; y: number } }>();
  for (const w of flow.connections) {
    const a = positions.get(w.source), b = positions.get(w.target); if (!a || !b) continue;
    const outgoing = flow.connections.filter(c => c.source === w.source), incoming = flow.connections.filter(c => c.target === w.target);
    ends.set(w.id, { id: w.id, target: w.target, start: { x: a.x + NODE_W, y: a.y + 45 + outgoing.indexOf(w) * Math.min(18, 65 / outgoing.length) }, end: { x: b.x - 6, y: b.y + 45 + incoming.indexOf(w) * Math.min(18, 65 / incoming.length) } });
  }
  const wires = routeCables([...ends.values()], Array.from(positions.values(), p => ({ x: p.x, y: p.y, width: NODE_W, height: NODE_H })));
  const name = (id: string) => flow.devices.find(d => d.id === id)?.name || "Unknown device";
  const toggle = (id: string) => setSelected(current => current === id ? "" : id);
  const nodes: FlowNode[] = [
    ...STAGES.map((label, i): StageLabel => ({ id: `stage:${i}`, type: "stage", position: { x: 24 + i * 340, y: 4 }, data: { label }, selectable: false, focusable: false, connectable: false })),
    ...flow.devices.map((d): DeviceCard => ({ id: d.id, type: "device", position: positions.get(d.id)!, width: NODE_W, height: NODE_H, focusable: false, selectable: false,
      data: { device: d, dim: !trace.devices.has(d.id), traced: selected === d.id, onTrace: () => toggle(d.id) } })),
  ];
  const edges: CableEdgeType[] = flow.connections.flatMap(w => {
    const routed = wires.get(w.id); if (!routed) return [];
    return [{ id: w.id, source: w.source, target: w.target, sourceHandle: "out", targetHandle: "in", type: "cable" as const, focusable: false,
      data: { routed, text: w.level === "unknown" ? "LEVEL ?" : w.level.toUpperCase(), detail: `${name(w.source)} → ${name(w.target)}: ${w.label || "Unnamed connection"}, ${LEVELS[w.level]}, ${w.confirmed ? "confirmed" : "unconfirmed"}` },
      ariaLabel: `Connection ${name(w.source)} to ${name(w.target)}`,
      markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18, color: COLOR[w.level], markerUnits: "userSpaceOnUse" },
      className: `audio-flow-wire wire-${w.level} ${trace.connections.has(w.id) ? "" : "audio-flow-dim"}`,
      style: { stroke: COLOR[w.level], strokeWidth: 3, strokeDasharray: w.confirmed ? undefined : "7 5" } }];
  });
  // A dragged or keyboard-started connection opens the same editor as Add connection, so the level rules still decide.
  const startConnection = (source: string, target = "") => { setWire({ ...newConnection(), source, target }); setDevice(null); setError(""); };
  const issues = flow.connections.filter(w => connectionProblem(flow, w));
  function saveDevice() {
    if (!device?.name.trim()) { setError("Enter a device name."); return; }
    if (flow.devices.length >= 100 && !flow.devices.some(d => d.id === device.id)) { setError("This flow supports up to 100 devices."); return; }
    const attachedProblem = deviceConnectionProblem(flow, device);
    if (attachedProblem) { setError(attachedProblem); return; }
    onChange({ ...flow, devices: flow.devices.some(d => d.id === device.id) ? flow.devices.map(d => d.id === device.id ? device : d) : [...flow.devices, device] });
    setSelected(device.id); setDevice(null); setError("");
  }
  function saveWire() {
    if (!wire) return;
    const problem = connectionProblem(flow, wire);
    if (problem) { setError(problem); return; }
    if (flow.connections.length >= 300 && !flow.connections.some(w => w.id === wire.id)) { setError("This flow supports up to 300 connections."); return; }
    onChange({ ...flow, connections: flow.connections.some(w => w.id === wire.id) ? flow.connections.map(w => w.id === wire.id ? wire : w) : [...flow.connections, wire] });
    setWire(null); setError("");
  }
  return <div className="audio-flow" ref={root}>
    <div className="audio-flow-toolbar">
      <label>Trace device<select aria-label="Trace device" value={selectedDevice ? selected : ""} onChange={e => setSelected(e.target.value)}><option value="">Whole system</option>{flow.devices.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
      <button aria-pressed={display === "diagram"} onClick={() => setMode("diagram")}>Diagram</button><button aria-pressed={display === "routes"} onClick={() => setMode("routes")}>Connections</button>
      <button onClick={() => { setDevice(newDevice()); setWire(null); setError(""); }}>Add device</button><button disabled={flow.devices.length < 2} onClick={() => { setWire(newConnection()); setDevice(null); setError(""); }}>Add connection</button>
    </div>
    <div className="audio-flow-legend"><span className="level-line">━ Line level</span><span className="level-speaker">━ Speaker level</span><span className="level-unknown">━ Level unconfirmed</span><span>┄ Unconfirmed route</span></div>
    <p className="audio-flow-note">Logical audio routing · Mains power not shown · Devices and connections are independent of channel and speaker tables. Save plan to keep changes.</p>
    {issues.length > 0 && <p role="alert" className="audio-flow-error">{issues.length} connection(s) have a signal mismatch. Open Connections to review. This drawing is not a wiring approval.</p>}
    {!flow.devices.length && <div className="audio-flow-empty"><h3>Trace the whole audio system</h3><p>Add devices and connect their outputs to inputs, or review a starting layout.</p><button onClick={() => setStarter(true)}>Powered tops + passive subs template</button></div>}
    {starter && <section className="audio-flow-editor" aria-label="Template preview"><h3>Review starting layout</h3><p>Mixer L/R → crossover/distribution → powered tops at line level. Sub feed → power amplifier → passive subs at speaker level.</p><p>Every device and route starts unconfirmed. Models, crossover settings, sub quantity and amp mode stay unknown. No existing table records are changed.</p><button onClick={() => { onChange(poweredTemplate()); setStarter(false); }}>Use unconfirmed template</button><button onClick={() => setStarter(false)}>Cancel template</button></section>}
    {flow.devices.length > 0 && display === "diagram" && <div className="audio-flow-canvas" role="region" aria-label="Audio signal diagram. Drag to pan and use the zoom buttons; use Trace device or Connections for full labels.">
      <FlowSurface<FlowNode> nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView nodesDraggable={false} nodesConnectable nodesFocusable={false} edgesFocusable={false} elementsSelectable={false} zoomOnScroll={false} preventScrolling={false}
        overviewColor={() => "#a99584"} onConnect={c => startConnection(c.source, c.target)} onEdgeClick={(_, edge) => { const found = flow.connections.find(w => w.id === edge.id); if (found) { setWire({ ...found }); setDevice(null); setError(""); } }}
        aria-label="Audio signal flow: blue line level, orange speaker level, grey unknown. Dashed routes are unconfirmed." />
    </div>}
    {display === "routes" && <div className="audio-flow-routes">{flow.connections.filter(w => trace.connections.has(w.id)).map(w => <article key={w.id} className={`route-${w.level}`}><h3>{name(w.source)} <span aria-label="to">→</span> {name(w.target)}</h3><strong>{LEVELS[w.level]} · {w.confirmed ? "Confirmed route" : "UNCONFIRMED route"}</strong><p>{w.label || "Connection name unconfirmed"}</p><p>Output: {w.sourcePort || "unconfirmed"} → Input: {w.targetPort || "unconfirmed"}</p>{w.notes && <p>{w.notes}</p>}{connectionProblem(flow, w) && <p className="audio-flow-error">{connectionProblem(flow, w)}</p>}<button onClick={() => { setWire({ ...w }); setDevice(null); setError(""); }}>Edit {w.label || "connection"}</button></article>)}{!flow.connections.length && <p>No connections recorded.</p>}</div>}
    {selectedDevice && <section className="audio-flow-detail"><h3>{selectedDevice.name}</h3><p>{KINDS[selectedDevice.kind]} · {selectedDevice.confirmed ? "Confirmed device" : "UNCONFIRMED device"} · Quantity: {selectedDevice.quantity || "unconfirmed"}</p><p>{selectedDevice.notes || "No additional details recorded."}</p><button onClick={() => { setDevice({ ...selectedDevice }); setWire(null); setError(""); }}>Edit selected device</button>{flow.devices.length > 1 && selectedDevice.kind !== "passive" && <button onClick={() => startConnection(selectedDevice.id)}>Connect from this device</button>}<button onClick={() => setMode("routes")}>Show traced connections</button></section>}
    {device && <form className="audio-flow-editor" aria-label="Device editor" onSubmit={e => { e.preventDefault(); saveDevice(); }}><h3>Device details</h3><label>Name<input autoFocus value={device.name} onChange={e => setDevice({ ...device, name: e.target.value })}/></label><label>Device role<select aria-label="Device role" value={device.kind} onChange={e => setDevice({ ...device, kind: e.target.value as Device["kind"] })}>{Object.entries(KINDS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><label>Quantity (blank = unconfirmed)<input value={device.quantity} onChange={e => setDevice({ ...device, quantity: e.target.value })}/></label><label>Evidence / unknowns<textarea value={device.notes} onChange={e => setDevice({ ...device, notes: e.target.value })}/></label><label><input type="checkbox" checked={device.confirmed} onChange={e => setDevice({ ...device, confirmed: e.target.checked })}/>Device identity confirmed</label><button type="submit">Apply device</button><button type="button" onClick={() => setDevice(null)}>Cancel edit</button>{flow.devices.some(d => d.id === device.id) && <button type="button" onClick={() => { if (window.confirm("Delete this device and its attached connections from the unsaved plan?")) { onChange({ ...flow, devices: flow.devices.filter(d => d.id !== device.id), connections: flow.connections.filter(w => w.source !== device.id && w.target !== device.id) }); setDevice(null); setSelected(""); } }}>Delete device</button>}</form>}
    {wire && <form className="audio-flow-editor" aria-label="Connection editor" onSubmit={e => { e.preventDefault(); saveWire(); }}><h3>Connection details</h3>{(["source", "target"] as const).map(key => <label key={key}>{key === "source" ? "From device" : "To device"}<select aria-label={key === "source" ? "From device" : "To device"} value={wire[key]} onChange={e => setWire({ ...wire, [key]: e.target.value })}><option value="">Choose device</option>{flow.devices.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>)}<label>Signal level<select aria-label="Signal level" value={wire.level} onChange={e => setWire({ ...wire, level: e.target.value as Connection["level"] })}>{Object.entries(LEVELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>{(["label", "sourcePort", "targetPort", "notes"] as const).map(key => <label key={key}>{{ label: "Connection name", sourcePort: "Output connector / pins", targetPort: "Input connector / pins", notes: "Evidence / unknowns" }[key]}<input value={wire[key]} onChange={e => setWire({ ...wire, [key]: e.target.value })}/></label>)}<label><input type="checkbox" checked={wire.confirmed} onChange={e => setWire({ ...wire, confirmed: e.target.checked })}/>Route physically confirmed</label><button type="submit">Apply connection</button><button type="button" onClick={() => setWire(null)}>Cancel edit</button>{flow.connections.some(w => w.id === wire.id) && <button type="button" onClick={() => { if (window.confirm("Delete this connection from the unsaved plan?")) { onChange({ ...flow, connections: flow.connections.filter(w => w.id !== wire.id) }); setWire(null); } }}>Delete connection</button>}</form>}
    {error && <p role="alert" className="audio-flow-error">{error}</p>}
  </div>;
}
