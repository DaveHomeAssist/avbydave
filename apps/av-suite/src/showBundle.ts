/* Whole-show snapshot for the /av/ console (Q-018).
   The `show` payload is the data named shows (Q-019) must carry: each saved
   department document, the standalone All issues log, and calculator inputs.
   Device preferences (theme, focus, intro, active job, panel layout) stay out. */

import { parseDoc as parseAudio } from "../../av-audio/src/model";
import { parseDocument as parseVideo } from "../../av-video/src/model";
import { parsePlan as parseLighting } from "../../av-lighting/src/model";
import { parsePlan as parseInfrastructure } from "../../infrastructure/src/model";
import { parsePlan as parseShop } from "../../the-shop/src/model";
import { parseRun as parseShowControl } from "../../show-control/src/model";
import { parseDocument as parseShowOps } from "../../show-ops/src/model";
import { parsePlan as parseFrontOffice } from "../../front-office/src/model";
import { parseStandalone, STANDALONE_KEY } from "./standaloneIssues";

export const SHOW_KIND = "avbydave.show";
export const SHOW_SCHEMA_VERSION = 1 as const;
export const SHOW_BUNDLE_FILE = "av-show.json";
export const SHOW_BUNDLE_MAX_BYTES = 20_000_000;

export const SHOW_DEPARTMENT_IDS = [
  "show-ops",
  "audio",
  "video",
  "lighting",
  "infrastructure",
  "shop",
  "show-control",
  "front-office",
  "calculator",
] as const;
export type ShowDepartmentId = typeof SHOW_DEPARTMENT_IDS[number];

export type ShowStore = {
  id: ShowDepartmentId | "issues";
  key: string;
  label: string;
  draftKey?: string;
};

/* Saved department documents and the standalone log. Layout and draft keys are
   listed only so restore can drop stale drafts; they are never exported. */
export const SHOW_STORES: ShowStore[] = [
  { id: "show-ops", key: "sbd.showOps.document.v1", label: "Show Ops", draftKey: "sbd.showOps.draft.v1" },
  { id: "audio", key: "sbd.avAudio.v1", label: "Audio", draftKey: "sbd.avAudio.draft.v1" },
  { id: "video", key: "sbd.avVideo.v1", label: "Video", draftKey: "sbd.avVideo.draft.v1" },
  { id: "lighting", key: "sbd.avLighting.v1", label: "Lighting", draftKey: "sbd.avLighting.draft.v1" },
  { id: "infrastructure", key: "sbd.infrastructure.v1", label: "Power, Network & Cable", draftKey: "sbd.infrastructure.draft.v1" },
  { id: "shop", key: "sbd.shop.v1", label: "The Shop", draftKey: "sbd.shop.draft.v1" },
  { id: "show-control", key: "sbd.showControl.v1", label: "Show Control", draftKey: "sbd.showControl.draft.v1" },
  { id: "front-office", key: "sbd.frontOffice.document.v1", label: "Front Office", draftKey: "sbd.frontOffice.draft.v1" },
  { id: "calculator", key: "avCalculator.v1", label: "AV Calculator" },
  { id: "issues", key: STANDALONE_KEY, label: "All issues" },
];

export const SHOW_GLOBAL_KEYS = [
  "av-theme-mode.v1",
  "sbd.avSuite.focus.v1",
  "sbd.avSuite.intro.v1",
  "sbd.avSuite.job.v1",
  "sbd.avSuite.workspace.v1",
  "sbd.avSuite.layout.v1",
] as const;

export type ShowPayload = {
  departments: Partial<Record<ShowDepartmentId, unknown>>;
  issues: unknown | null;
};

export type ShowBundle = {
  kind: typeof SHOW_KIND;
  schemaVersion: typeof SHOW_SCHEMA_VERSION;
  exportedAt: string;
  showName?: string;
  show: ShowPayload;
};

export type RestoreAction = "restore" | "replace" | "clear";
export type RestorePreviewItem = {
  id: ShowStore["id"];
  label: string;
  inFile: boolean;
  savedHere: boolean;
  action: RestoreAction;
  summary: string;
  incomingSummary?: string;
  savedSummary?: string;
};
export type RestorePreview = {
  showName?: string;
  exportedAt: string;
  items: RestorePreviewItem[];
  restoring: RestorePreviewItem[];
  replacing: RestorePreviewItem[];
};

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const DEPARTMENT_FILE_HINTS: { match: (value: Record<string, unknown>) => boolean; label: string }[] = [
  { match: value => value.schema === "system-by-dave.show-ops.v1", label: "Show Ops" },
  { match: value => value.schema === "system-by-dave.av-audio.v1", label: "Audio" },
  { match: value => value.schema === "system-by-dave.av-video.v1", label: "Video" },
  { match: value => value.schema === "system-by-dave.av-lighting.v1" || value.schema === "system-by-dave.lighting-patch.v1", label: "Lighting" },
  { match: value => value.schema === "system-by-dave.infrastructure.v1", label: "Power, Network & Cable" },
  { match: value => value.schema === "system-by-dave.shop.v1", label: "The Shop" },
  { match: value => value.schema === "system-by-dave.show-control.v1", label: "Show Control" },
  { match: value => value.version === 1 && Array.isArray(value.jobs) && Array.isArray(value.clients), label: "Front Office" },
];

const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;

const text = (value: unknown, max = 200) => typeof value === "string" ? value.trim().slice(0, max) : "";

function fail(message: string): never {
  throw new Error(message);
}

function parseJson(raw: string, label: string): unknown {
  try { return JSON.parse(raw); }
  catch { fail(`${label} is not valid JSON. Nothing was changed.`); }
}

function validateDepartment(id: ShowDepartmentId, value: unknown): void {
  try {
    if (id === "show-ops") parseShowOps(value);
    else if (id === "audio") parseAudio(value);
    else if (id === "video") parseVideo(JSON.stringify(value));
    else if (id === "lighting") parseLighting(value);
    else if (id === "infrastructure") parseInfrastructure(value);
    else if (id === "shop") parseShop(value);
    else if (id === "show-control") parseShowControl(value);
    else if (id === "front-office") parseFrontOffice(value);
    else if (id === "calculator") {
      if (!record(value)) fail("AV Calculator data must be an object.");
    }
  } catch (error) {
    const detail = error instanceof Error && error.message ? ` ${error.message}` : "";
    fail(`The ${SHOW_STORES.find(store => store.id === id)?.label || id} data in this file is not a usable saved plan.${detail} Nothing was changed.`);
  }
}

function validateIssues(value: unknown): void {
  const parsed = parseStandalone(JSON.stringify(value));
  if (!parsed.writable) fail(`${parsed.notice || "The All issues log in this file is unreadable."} Nothing was changed.`);
}

export function summarizeShowItem(id: ShowStore["id"], value: unknown): string {
  const doc = record(value);
  if (!doc) return "Saved data";
  if (id === "show-ops") {
    const rooms = Array.isArray(doc.rooms) ? doc.rooms.length : 0;
    const crew = Array.isArray(doc.crew) ? doc.crew.length : 0;
    const tasks = Array.isArray(doc.tasks) ? doc.tasks.length : 0;
    return `${text(doc.show) || "Untitled show"} · ${rooms} rooms · ${crew} crew · ${tasks} tasks`;
  }
  if (id === "audio") {
    const channels = Array.isArray(doc.channels) ? doc.channels.length : 0;
    const speakers = Array.isArray(doc.speakers) ? doc.speakers.length : 0;
    return `${text(doc.title) || "Untitled audio plan"} · ${channels} channels · ${speakers} speaker zones`;
  }
  if (id === "video") {
    const routes = Array.isArray(doc.routes) ? doc.routes.length : 0;
    return `${text(doc.title) || "Untitled video plan"} · ${routes} routes`;
  }
  if (id === "lighting") {
    const meta = record(doc.meta);
    const items = Array.isArray(doc.items) ? doc.items.length : 0;
    return `${text(meta?.showName) || "Untitled lighting plan"} · ${items} fixtures`;
  }
  if (id === "infrastructure") {
    const records = Array.isArray(doc.records) ? doc.records.length : 0;
    return `${text(doc.name) || "Untitled infrastructure plan"} · ${records} records`;
  }
  if (id === "shop") {
    const items = Array.isArray(doc.items) ? doc.items.length : 0;
    return `${text(doc.name) || "Untitled shop plan"} · ${items} items`;
  }
  if (id === "show-control") {
    const cues = Array.isArray(doc.cues) ? doc.cues.length : 0;
    return `${text(doc.title) || "Untitled show"} · ${cues} cues`;
  }
  if (id === "front-office") {
    const jobs = Array.isArray(doc.jobs) ? doc.jobs.length : 0;
    const clients = Array.isArray(doc.clients) ? doc.clients.length : 0;
    return `${jobs} jobs · ${clients} clients`;
  }
  if (id === "calculator") return "Saved calculator inputs";
  if (id === "issues") {
    const items = Array.isArray(doc.items) ? doc.items.length : 0;
    return `${items} standalone ${items === 1 ? "issue" : "issues"}`;
  }
  return "Saved data";
}

export function showNameOf(payload: ShowPayload): string | undefined {
  const ops = record(payload.departments["show-ops"]);
  const lighting = record(record(payload.departments.lighting)?.meta);
  const video = record(payload.departments.video);
  const audio = record(payload.departments.audio);
  const control = record(payload.departments["show-control"]);
  const infra = record(payload.departments.infrastructure);
  const shop = record(payload.departments.shop);
  const name = text(ops?.show) || text(lighting?.showName) || text(video?.title) || text(audio?.title) || text(control?.title) || text(infra?.name) || text(shop?.name);
  if (!name || /^Untitled\b/i.test(name)) return undefined;
  return name;
}

export function emptyShowPayload(): ShowPayload {
  return { departments: {}, issues: null };
}

export function readShowPayload(storage: Pick<Storage, "getItem">): ShowPayload {
  const payload = emptyShowPayload();
  for (const store of SHOW_STORES) {
    let raw: string | null;
    try { raw = storage.getItem(store.key); }
    catch { fail("Browser storage is unavailable, so this show cannot be read."); }
    if (raw === null) continue;
    const value = parseJson(raw, `Saved ${store.label} data`);
    if (store.id === "issues") {
      validateIssues(value);
      payload.issues = value;
    } else {
      validateDepartment(store.id, value);
      payload.departments[store.id] = value;
    }
  }
  return payload;
}

export function payloadHasData(payload: ShowPayload): boolean {
  return payload.issues !== null || SHOW_DEPARTMENT_IDS.some(id => payload.departments[id] !== undefined);
}

export function buildShowBundle(payload: ShowPayload, exportedAt = new Date().toISOString()): ShowBundle {
  const bundle: ShowBundle = {
    kind: SHOW_KIND,
    schemaVersion: SHOW_SCHEMA_VERSION,
    exportedAt,
    show: {
      departments: { ...payload.departments },
      issues: payload.issues,
    },
  };
  const showName = showNameOf(payload);
  if (showName) bundle.showName = showName;
  return bundle;
}

export function serializeShowBundle(bundle: ShowBundle): string {
  return `${JSON.stringify(bundle, null, 2)}\n`;
}

export function exportShowBundle(storage: Pick<Storage, "getItem">, exportedAt?: string): ShowBundle {
  const payload = readShowPayload(storage);
  if (!payloadHasData(payload)) fail("Nothing saved to export. Save a department, then export the whole show.");
  return buildShowBundle(payload, exportedAt);
}

function departmentHint(value: Record<string, unknown>): string | undefined {
  return DEPARTMENT_FILE_HINTS.find(entry => entry.match(value))?.label;
}

export function parseShowBundle(raw: string): ShowBundle {
  if (typeof raw !== "string" || !raw.trim()) fail("Choose a whole-show JSON file. Nothing was changed.");
  if (raw.length > SHOW_BUNDLE_MAX_BYTES) fail("That file is too large to restore. Nothing was changed.");
  const parsed = parseJson(raw, "This file");
  const doc = record(parsed);
  if (!doc) fail("This file is not a whole-show backup. Nothing was changed.");
  const hint = departmentHint(doc);
  if (hint) fail(`This file is a ${hint} backup. Import it from ${hint}. Restore whole show needs an ${SHOW_BUNDLE_FILE} file. Nothing was changed.`);
  if (doc.kind !== SHOW_KIND) fail("This file is not a whole-show backup. Nothing was changed.");
  if (doc.schemaVersion !== SHOW_SCHEMA_VERSION) fail("This whole-show file uses an unsupported version. Nothing was changed.");
  if (typeof doc.exportedAt !== "string" || !doc.exportedAt.trim() || Number.isNaN(Date.parse(doc.exportedAt))) fail("This whole-show file is missing a valid export time. Nothing was changed.");
  const show = record(doc.show);
  if (!show) fail("This whole-show file is missing its show data. Nothing was changed.");
  const departments = record(show.departments);
  if (!departments) fail("This whole-show file is missing department data. Nothing was changed.");
  const payload = emptyShowPayload();
  for (const [id, value] of Object.entries(departments)) {
    if (!SHOW_DEPARTMENT_IDS.includes(id as ShowDepartmentId)) fail(`This whole-show file names an unknown department (${id.slice(0, 40)}). Nothing was changed.`);
    if (value === undefined) continue;
    validateDepartment(id as ShowDepartmentId, value);
    payload.departments[id as ShowDepartmentId] = value;
  }
  if (show.issues !== undefined && show.issues !== null) {
    validateIssues(show.issues);
    payload.issues = show.issues;
  }
  if (!payloadHasData(payload)) fail("This whole-show file has no saved department data. Nothing was changed.");
  const bundle = buildShowBundle(payload, doc.exportedAt);
  const named = text(doc.showName);
  if (named) bundle.showName = named;
  return bundle;
}

function readSaved(storage: Pick<Storage, "getItem">, store: ShowStore): unknown | null {
  let raw: string | null;
  try { raw = storage.getItem(store.key); }
  catch { fail("Browser storage is unavailable, so saved departments cannot be checked."); }
  if (raw === null) return null;
  try { return JSON.parse(raw); }
  catch { return { unreadable: true }; }
}

export function previewShowRestore(bundle: ShowBundle, storage: Pick<Storage, "getItem">): RestorePreview {
  const items: RestorePreviewItem[] = [];
  for (const store of SHOW_STORES) {
    const incoming = store.id === "issues" ? bundle.show.issues : bundle.show.departments[store.id];
    const inFile = incoming !== undefined && incoming !== null;
    const current = readSaved(storage, store);
    const savedHere = current !== null;
    if (!inFile && !savedHere) continue;
    const action: RestoreAction = inFile && savedHere ? "replace" : inFile ? "restore" : "clear";
    const incomingSummary = inFile ? summarizeShowItem(store.id, incoming) : undefined;
    const savedSummary = !savedHere ? undefined : current && record(current)?.unreadable ? "Unreadable saved data" : summarizeShowItem(store.id, current);
    const summary = incomingSummary || savedSummary || "Saved data";
    items.push({ id: store.id, label: store.label, inFile, savedHere, action, summary, incomingSummary, savedSummary });
  }
  return {
    showName: bundle.showName,
    exportedAt: bundle.exportedAt,
    items,
    restoring: items.filter(item => item.inFile),
    replacing: items.filter(item => item.savedHere),
  };
}

function snapshot(storage: Store): Record<string, string | null> {
  const keys = [...SHOW_STORES.map(store => store.key), ...SHOW_STORES.flatMap(store => store.draftKey ? [store.draftKey] : [])];
  return Object.fromEntries(keys.map(key => [key, storage.getItem(key)]));
}

function writeKey(storage: Store, key: string, value: string | null) {
  if (value === null) storage.removeItem(key);
  else storage.setItem(key, value);
  if (storage.getItem(key) !== value) fail("Restore could not be verified. Export your work before leaving.");
}

/* Put saved keys back after a failed write. Clearing first matters: with storage
   nearly full, an old value may not fit beside the new ones it replaces. */
export function rollBack(storage: Store, before: Record<string, string | null>): void {
  for (const key of Object.keys(before)) storage.removeItem(key);
  for (const [key, value] of Object.entries(before)) if (value !== null) writeKey(storage, key, value);
}

export function applyShowRestore(bundle: ShowBundle, storage: Store): void {
  const before = snapshot(storage);
  try {
    for (const store of SHOW_STORES) {
      const incoming = store.id === "issues" ? bundle.show.issues : bundle.show.departments[store.id];
      writeKey(storage, store.key, incoming === undefined || incoming === null ? null : JSON.stringify(incoming));
      if (store.draftKey) writeKey(storage, store.draftKey, null);
    }
  } catch (error) {
    try {
      rollBack(storage, before);
    } catch { /* original failure is reported below */ }
    throw error instanceof Error ? error : new Error("Restore did not finish. Saved departments were left as they were.");
  }
}

export function detectDepartmentFile(raw: string): string | undefined {
  try {
    const doc = record(JSON.parse(raw));
    return doc ? departmentHint(doc) : undefined;
  } catch { return undefined; }
}
