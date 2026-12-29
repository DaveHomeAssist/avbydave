import type { PrintSheet } from "../../shared/av-console/printSheet";
import { cueText, type CueRef } from "./cueLinks";
import { displayName } from "./displays";
import type { VideoDocument } from "./model";

/* Modules that are switched off stay off the sheet, as they do on screen. */
export function printDoc(doc: VideoDocument, cues: CueRef[] | null = null): PrintSheet {
  const { modules } = doc;
  const route = (id: string) => { const found = doc.routes.find(item => item.id === id); return found ? found.route || [found.source, found.destination].filter(Boolean).join(" to ") : ""; };
  const cue = (row: { cue: string; cueId?: string }) => { const linked = cues?.find(item => item.id === row.cueId); return row.cue || (linked ? cueText(linked) : ""); };
  const backup = (value: string) => modules.backups ? value : "";
  const patch = (value: string) => modules.patch ? value : "";
  const displays = modules.displays ? doc.displays : [];
  return { department: "Video", title: doc.title, sections: [
    { heading: "Routes", columns: ["Route", "Source", "Converter", "Input", "Processor", "Output", "Destination", "Format", "Connector", "Status", "Backup", "Notes"], rows: doc.routes.map((row, index) => [row.route || index + 1, row.source, patch(row.converter), patch(row.input), row.processor, patch(row.output), row.destination, row.format, row.connector, row.status, backup(row.backup), row.notes]) },
    { heading: "Displays", columns: ["Display", "Type", "Input", "Processor", "Resolution", "Aspect", "Refresh", "Route", "Status", "Backup", "Notes"], rows: displays.filter(row => row.kind === "display").map(row => [displayName(row), row.type, row.input, row.processor, row.resolution, row.aspect, row.refresh, route(row.routeId) || row.route, row.status, backup(row.backup), row.notes]) },
    { heading: "Projection", columns: ["Screen", "Surface", "Size", "Aspect", "Projector", "Lens", "Throw", "Position", "Input", "Blend", "Route", "Status", "Backup", "Notes"], rows: displays.filter(row => row.kind === "projection").map(row => [displayName(row), row.surface, row.size, row.aspect, row.projector, row.lens, row.throwDistance, row.position, row.input, row.blend, route(row.routeId) || row.route, row.status, backup(row.backup), row.notes]) },
    { heading: "Camera shots", columns: ["Shot", "Cue", "Camera", "Type", "Subject", "Framing", "Movement", "Preset", "Route", "Status", "Notes"], rows: (modules.cameras ? doc.shots : []).map((row, index) => [row.number || index + 1, cue(row), row.camera, row.type, row.subject, row.framing, row.movement, row.preset, route(row.routeId), row.status, row.notes]) },
    { heading: "Playback", columns: ["Cue", "File", "Type", "Duration", "Aspect", "Audio", "Destination", "Route", "Status", "Backup", "Notes"], rows: (modules.playback ? doc.cues : []).map((row, index) => [cue(row) || index + 1, row.file, row.type, row.duration, row.aspect, row.audio, row.destination, route(row.routeId), row.status, backup(row.backup), row.notes]) },
  ] };
}
