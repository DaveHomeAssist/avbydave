// One canvas for signal diagrams in the console (reconciliation B3, stage 2).
// It owns pan, zoom, the overview map, the dotted background and the cable edge that
// draws a wire from the shared router. A pack supplies its own device nodes, its
// wires and what a new connection means; nothing here knows a pack's document.
import { useRef, useState, type ReactNode } from "react";
import { Background, BackgroundVariant, BaseEdge, ControlButton, Controls, MiniMap, ReactFlow, type Edge, type EdgeProps, type Node, type ReactFlowInstance, type ReactFlowProps } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import "./surface.css";
import type { RoutedPath } from "./routing";

export type CableData = { routed: RoutedPath; text: string; detail: string };
export type CableEdgeType = Edge<CableData, "cable">;
export function CableEdge({ id, data, markerEnd, style }: EdgeProps<CableEdgeType>) {
  if (!data) return null;
  const { routed, text, detail } = data;
  const label = routed.label;
  return <g><title>{detail}{routed.blocked ? " · Devices overlap: arrange to show this cable" : ""}</title>
    <BaseEdge id={id} path={routed.path} markerEnd={routed.blocked ? undefined : markerEnd} style={style} interactionWidth={28} />
    {label && label.width > text.length * 7 + 20 && <g className="cable-label" transform={`translate(${label.x}, ${label.y})`}><rect x={-text.length * 3.5 - 6} y={-19} width={text.length * 7 + 12} height={16} rx={3} /><text textAnchor="middle" y={-7}>{text}</text></g>}
    {routed.blocked && <text x={routed.points[0].x + 24} y={routed.points[0].y - 9} className="cable-blocked">Arrange overlapping devices</text>}
  </g>;
}
const edgeTypes = { cable: CableEdge };
const fitOptions = { padding: .15, maxZoom: 1 };

type Props<N extends Node> = Omit<ReactFlowProps<N, CableEdgeType>, "edgeTypes" | "proOptions" | "children" | "className"> & {
  /** Classes for the frame around the canvas; overlays passed as children sit inside it. */
  className?: string;
  /** Fill for a device in the overview map. */
  overviewColor?: (node: N) => string;
  children?: ReactNode;
};
export function FlowSurface<N extends Node>({ className = "", overviewColor, children, onInit, ...flowProps }: Props<N>) {
  const flow = useRef<ReactFlowInstance<N, CableEdgeType> | null>(null);
  const [overview, setOverview] = useState(false);
  return <div className={`flow-surface ${className}`.trim()}>
    <ReactFlow<N, CableEdgeType> proOptions={{ hideAttribution: true }} edgeTypes={edgeTypes} fitViewOptions={fitOptions} minZoom={.15} maxZoom={2} deleteKeyCode={null} edgesReconnectable={false}
      isValidConnection={connection => connection.source !== connection.target} {...flowProps}
      onInit={instance => { flow.current = instance; onInit?.(instance); }}>
      <Background variant={BackgroundVariant.Dots} gap={24} size={1} color="var(--av-line-strong)" />
      <Controls showZoom={false} showInteractive={false} fitViewOptions={fitOptions}>
        <ControlButton title="Zoom in" aria-label="Zoom in" onClick={() => void flow.current?.zoomIn({ duration: 120 })}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5M10.5 7.5v6m-3-3h6" /></svg></ControlButton>
        <ControlButton title="Zoom out" aria-label="Zoom out" onClick={() => void flow.current?.zoomOut({ duration: 120 })}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5m-8-10h-6" /></svg></ControlButton>
        <ControlButton title="Toggle overview" aria-label="Toggle overview" aria-pressed={overview} onClick={() => setOverview(!overview)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="3" width="20" height="18" rx="2" /><path d="m8 3 1 18m7-18-1 18" /></svg></ControlButton>
      </Controls>
      {overview && <MiniMap<N> pannable zoomable nodeColor={overviewColor} maskColor="var(--av-overlay)" />}
    </ReactFlow>
    {children}
  </div>;
}
