import { empty, validate, KEY, type Document } from "../../../show-ops/model.mjs";
import { workspaceSchema, type Workspace, type PanelDef, type View } from "../../shared/av-console/layout";
import { keepJob, withJob } from "../../shared/av-console/job";

export type ShowDocument = Document & { workspace?: Workspace; jobId?: string };
export const DRAFT_KEY = "sbd.showOps.draft.v1";
export const LAYOUT_KEY = "sbd.showOps.layout.v1";
export const LIBRARY: PanelDef[] = [
  { type: "rooms", name: "Rooms", group: "Common", description: "Room readiness, owners and blockers.", minW: 3, minH: 3, lit: true },
  { type: "crew", name: "Crew", group: "Common", description: "Crew calls, details and attendance recorded by the operator.", minW: 3, minH: 3 },
  { type: "tasks", name: "Tasks", group: "Common", description: "Open work, owners and next actions.", minW: 3, minH: 3 },
  { type: "timeline", name: "Timeline", group: "Planning", description: "Show board: rooms by time for every show day, with sessions, turns, pinch windows and the live clock.", minW: 6, minH: 4 },
  { type: "turns", name: "Turns", group: "Planning", description: "Show board turn stack, pinch windows, live now and next turns for the selected day.", minW: 3, minH: 3 },
  { type: "handoff", name: "Handoff", group: "Planning", description: "Live summary of outstanding rooms, crew and tasks.", minW: 3, minH: 3 },
  { type: "callsheet", name: "Call sheet", group: "Planning", description: "Printable crew call sheet with times, roles and contacts, and a calendar file of the calls.", minW: 4, minH: 3 },
  { type: "document", name: "Project", group: "Utilities", description: "Show identity, notes, Save, export, restore and reviewed copies from Room Check, Task Board or Crew Call.", minW: 4, minH: 4 },
];
export const DEFAULT_VIEWS: View[] = [
  { id: "operations", name: "Operations", panels: [
    { id: "rooms", type: "rooms", x: 0, y: 0, w: 4, h: 8 },
    { id: "crew", type: "crew", x: 4, y: 0, w: 4, h: 8 },
    { id: "tasks", type: "tasks", x: 8, y: 0, w: 4, h: 8 },
  ] },
  { id: "board", name: "Show board", panels: [
    { id: "timeline", type: "timeline", x: 0, y: 0, w: 8, h: 8 },
    { id: "turns", type: "turns", x: 8, y: 0, w: 4, h: 8 },
  ] },
  { id: "calls", name: "Call sheet", panels: [
    { id: "calls-crew", type: "crew", x: 0, y: 0, w: 5, h: 8 },
    { id: "callsheet", type: "callsheet", x: 5, y: 0, w: 7, h: 8 },
  ] },
  { id: "briefing", name: "Briefing", panels: [
    { id: "document", type: "document", x: 0, y: 0, w: 6, h: 8 },
    { id: "handoff", type: "handoff", x: 6, y: 0, w: 6, h: 8 },
  ] },
];

// Keep the existing domain validator and copy functions authoritative. Layout
// validation is composed at the console boundary, never mixed into domain data.
export function parseDocument(value: unknown): ShowDocument {
  const doc = withJob(validate(value), value);
  const workspace = (value as { workspace?: unknown }).workspace;
  return workspace === undefined ? doc : { ...doc, workspace: workspaceSchema.parse(workspace) };
}
export function preserveWorkspace(current: ShowDocument, next: Document): ShowDocument {
  return keepJob(current, current.workspace ? { ...next, workspace: current.workspace } : next);
}
export function loadDocument(storage: Pick<Storage, "getItem">) {
  let raw: string | null = null;
  try { raw = storage.getItem(KEY); return { raw, doc: raw === null ? empty() : parseDocument(JSON.parse(raw)), error: "" }; }
  catch { return { raw, doc: empty(), error: "Saved Show Ops data could not be read. It has not been changed. Save is disabled; download original bytes and export new work before recovery." }; }
}
export function saveDocument(storage: Pick<Storage, "getItem" | "setItem">, doc: ShowDocument, baseline: string | null) {
  if (storage.getItem(KEY) !== baseline) throw new Error("Another tab changed this show. Export your edits, reload and review before saving.");
  const raw = JSON.stringify(parseDocument(doc));
  storage.setItem(KEY, raw);
  if (storage.getItem(KEY) !== raw) throw new Error("Save readback failed. Keep this tab open and export your edits.");
  return raw;
}
