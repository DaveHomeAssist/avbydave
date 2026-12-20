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

## Not done yet (stage 2)

A shared canvas component with pan, zoom, port drag and keyboard connect.
Audio's diagram is still a fixed column layout with form based editing; Video
keeps its interactive canvas in `apps/av-video/src/FlowCanvas.tsx`.

Checks: `apps/shared/av-console/flow/routing.test.ts` (pack neutral),
`apps/av-video/src/routing.test.ts` (Video sample graph and handoff),
`scripts/probe_av_video_graph.mjs` and `npm run test:av-audio-flow-browser`.
