# Shared flow router

`apps/shared/av-console/flow/routing.ts` is the one wire router for signal
diagrams in the console (reconciliation B3, stage 1, 2026-12-20). It draws
orthogonal wires that go around device boxes and keeps parallel wires in
separate lanes.

| Surface | How it uses the router |
| --- | --- |
| Video signal canvas and its SVG handoff | `routeCables` through `apps/av-video/src/graph.ts`, unchanged behavior |
| Audio signal flow diagram | `routeCables`, with the column layout's device boxes as obstacles. Wires used to be curves that could pass through a device |

No saved data changed. Audio and Video keep their own device kinds, wire
fields and schemas, and their documents load without migration.

## Shared canvas (stage 2, 2026-12-20)

`apps/shared/av-console/flow/FlowSurface.tsx` is the one canvas for signal
diagrams. It owns pan, zoom buttons, the overview map, the dotted background,
the cable edge that draws a routed wire, and the rule that a device cannot
connect to itself. Its chrome is styled in `surface.css` beside it. A pack
supplies its device cards, its wires and what a new connection means.

| Surface | What the pack adds |
| --- | --- |
| Video signal canvas (`apps/av-video/src/FlowCanvas.tsx`) | Draggable devices with saved positions, per cable ports, route tracing, the device dialog. Behavior unchanged |
| Audio signal flow (`apps/av-audio/src/SignalFlow.tsx`) | Device cards in fixed stage columns, level coloured wires, trace on click or Enter |

Audio gained, with no schema change:

- Pan by dragging the background, zoom with the canvas buttons, and an overview
  map. The mouse wheel still scrolls the panel.
- Port drag: drag from a device's right port to another device's left port.
  It opens the existing Connection editor with both ends filled in, so the
  level rules still decide and nothing is added until Apply.
- Keyboard connect: trace a device, then "Connect from this device" opens the
  same editor with the source filled in.
- Clicking a wire opens that connection in the editor.

Audio devices are not arranged by hand. Their place comes from the device role,
so no position is stored and saved plans load without migration.

Checks: `apps/shared/av-console/flow/routing.test.ts` (pack neutral),
`apps/av-video/src/routing.test.ts` (Video sample graph and handoff),
`scripts/probe_av_video_graph.mjs` and `npm run test:av-audio-flow-browser`
(zoom, keyboard connect and port drag in the retained run).
