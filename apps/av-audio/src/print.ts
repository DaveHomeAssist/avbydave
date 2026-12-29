import type { PrintSheet } from "../../shared/av-console/printSheet";
import { KINDS, LEVELS } from "./flow";
import type { AudioDoc } from "./model";

export function printDoc(doc: AudioDoc): PrintSheet {
  const flow = doc.signalFlow ?? { devices: [], connections: [] };
  const device = (id: string) => flow.devices.find(item => item.id === id)?.name ?? "";
  const end = (id: string, port?: string) => [device(id), port].filter(Boolean).join(" · ");
  return { department: "Audio", title: doc.title, sections: [
    { heading: "Inputs", columns: ["Channel", "Source", "Type", "Connector", "Location", "Status"], rows: doc.channels.map(row => [row.channel, row.source, row.type, row.conn, row.location, row.inputStatus]) },
    { heading: "Patch", columns: ["Channel", "Source", "Console", "Stage box", "Input", "Phantom", "Gain", "Destination", "Monitor", "Status"], rows: doc.channels.map(row => [row.channel, row.source, row.console, row.stagebox, row.input, row.phantom, row.gain, row.destination, row.monitor, row.patchStatus]) },
    { heading: "Line check", columns: ["Channel", "Source", "Status", "Tech", "Talkback", "Problem", "Notes"], rows: doc.channels.map(row => [row.channel, row.source, row.lineCheckStatus, row.tech, row.talkback, row.problem, row.notes]) },
    { heading: "Speakers", columns: ["Zone", "Speaker", "Type", "Processor", "Output", "Amp", "Cable", "Trim", "Delay", "Coverage", "Status", "Backup", "Notes"], rows: doc.speakers.map(row => [row.zone, row.speaker, row.type, row.processor, row.output, row.amp, row.cable, row.trim, row.delay, row.coverage, row.status, row.backup, row.notes]) },
    { heading: "Signal flow devices", columns: ["Device", "Kind", "Quantity", "Confirmed", "Notes"], rows: flow.devices.map(item => [item.name, KINDS[item.kind], item.quantity, item.confirmed ? "Yes" : "No", item.notes]) },
    { heading: "Signal flow connections", columns: ["From", "To", "Label", "Level", "Confirmed", "Notes"], rows: flow.connections.map(wire => [end(wire.source, wire.sourcePort), end(wire.target, wire.targetPort), wire.label, LEVELS[wire.level], wire.confirmed ? "Yes" : "No", wire.notes]) },
  ] };
}
