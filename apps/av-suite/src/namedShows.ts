/* Named shows for the /av/ console (Q-019).
   Each show carries Q-018's whole-show payload plus the exact saved strings for
   those keys, so a switch or reload cannot drop a field. Live department keys
   stay the working copy of the active show. Theme, layout and other device
   preferences stay out of per-show data. */

import {
  applyShowRestore,
  emptyShowPayload,
  payloadHasData,
  rollBack,
  SHOW_DEPARTMENT_IDS,
  SHOW_GLOBAL_KEYS,
  SHOW_STORES,
  showNameOf,
  type ShowBundle,
  type ShowDepartmentId,
  type ShowPayload,
} from "./showBundle";

export const NAMED_SHOWS_KEY = "sbd.avSuite.shows.v1";
export const NAMED_SHOWS_SCHEMA_VERSION = 1 as const;
export const DEFAULT_SHOW_NAME = "Untitled show";
export const SHOW_NAME_MAX = 80;

export type ShowRecords = Partial<Record<string, string>>;

export type NamedShow = {
  id: string;
  name: string;
  updatedAt: string;
  show: ShowPayload;
  records: ShowRecords;
};

export type NamedShowsRegistry = {
  schemaVersion: typeof NAMED_SHOWS_SCHEMA_VERSION;
  activeId: string;
  shows: NamedShow[];
};

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type Reader = Pick<Storage, "getItem">;

const LIVE_KEYS = SHOW_STORES.map(store => store.key);
const DRAFT_KEYS = SHOW_STORES.flatMap(store => store.draftKey ? [store.draftKey] : []);

function fail(message: string): never {
  throw new Error(message);
}

function nowIso(at?: string): string {
  return at && !Number.isNaN(Date.parse(at)) ? at : new Date().toISOString();
}

function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `show-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function cleanShowName(value: unknown, fallback = DEFAULT_SHOW_NAME): string {
  const name = typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, SHOW_NAME_MAX) : "";
  return name || fallback;
}

function readRaw(storage: Reader, key: string): string | null {
  try { return storage.getItem(key); }
  catch { fail("Browser storage is unavailable, so named shows cannot be read."); }
}

function writeKey(storage: Store, key: string, value: string | null) {
  if (value === null) storage.removeItem(key);
  else storage.setItem(key, value);
  if (storage.getItem(key) !== value) fail("Named show data could not be verified. Export your work before leaving.");
}

export function liveShowRecords(storage: Reader): ShowRecords {
  const records: ShowRecords = {};
  for (const key of LIVE_KEYS) {
    const raw = readRaw(storage, key);
    if (raw !== null) records[key] = raw;
  }
  return records;
}

export function recordsHaveData(records: ShowRecords): boolean {
  return LIVE_KEYS.some(key => typeof records[key] === "string");
}

function parseStored(raw: string): unknown {
  try { return JSON.parse(raw); }
  catch { return undefined; }
}

export function payloadFromRecords(records: ShowRecords): ShowPayload {
  const payload = emptyShowPayload();
  for (const store of SHOW_STORES) {
    const raw = records[store.key];
    if (typeof raw !== "string") continue;
    const value = parseStored(raw);
    if (value === undefined) continue;
    if (store.id === "issues") payload.issues = value;
    else payload.departments[store.id] = value;
  }
  return payload;
}

export function recordsFromPayload(payload: ShowPayload): ShowRecords {
  const records: ShowRecords = {};
  for (const store of SHOW_STORES) {
    const value = store.id === "issues" ? payload.issues : payload.departments[store.id];
    if (value === undefined || value === null) continue;
    records[store.key] = JSON.stringify(value);
  }
  return records;
}

function cloneRecords(records: ShowRecords): ShowRecords {
  return { ...records };
}

function clonePayload(payload: ShowPayload): ShowPayload {
  return {
    departments: { ...payload.departments },
    issues: payload.issues,
  };
}

function showFromRecords(records: ShowRecords, name: string, at: string, id = newId()): NamedShow {
  const show = payloadFromRecords(records);
  return {
    id,
    name: cleanShowName(name, showNameOf(show) || DEFAULT_SHOW_NAME),
    updatedAt: at,
    show,
    records: cloneRecords(records),
  };
}

function snapshotEquals(a: ShowRecords, b: ShowRecords): boolean {
  return LIVE_KEYS.every(key => (a[key] ?? null) === (b[key] ?? null));
}

function parseRegistry(raw: string | null): NamedShowsRegistry | null {
  if (raw === null) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); }
  catch { fail("Saved named shows are not valid JSON. Nothing was changed."); }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) fail("Saved named shows are unreadable. Nothing was changed.");
  const doc = parsed as Record<string, unknown>;
  if (doc.schemaVersion !== NAMED_SHOWS_SCHEMA_VERSION) fail("Saved named shows use an unsupported version. Nothing was changed.");
  if (typeof doc.activeId !== "string" || !doc.activeId.trim()) fail("Saved named shows are missing the active show. Nothing was changed.");
  if (!Array.isArray(doc.shows) || doc.shows.length === 0) fail("Saved named shows are missing the show list. Nothing was changed.");
  const shows: NamedShow[] = [];
  for (const entry of doc.shows) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) fail("A saved named show is unreadable. Nothing was changed.");
    const row = entry as Record<string, unknown>;
    if (typeof row.id !== "string" || !row.id.trim()) fail("A saved named show is missing its id. Nothing was changed.");
    const records = row.records && typeof row.records === "object" && !Array.isArray(row.records)
      ? Object.fromEntries(Object.entries(row.records as Record<string, unknown>).flatMap(([key, value]) => LIVE_KEYS.includes(key) && typeof value === "string" ? [[key, value]] : []))
      : recordsFromPayload(payloadFromUnknown(row.show));
    const show = payloadFromUnknown(row.show);
    const mergedShow = payloadHasData(show) ? show : payloadFromRecords(records);
    shows.push({
      id: row.id,
      name: cleanShowName(row.name, showNameOf(mergedShow) || DEFAULT_SHOW_NAME),
      updatedAt: typeof row.updatedAt === "string" && !Number.isNaN(Date.parse(row.updatedAt)) ? row.updatedAt : nowIso(),
      show: mergedShow,
      records: Object.keys(records).length ? records : recordsFromPayload(mergedShow),
    });
  }
  if (!shows.some(show => show.id === doc.activeId)) fail("Saved named shows point at a missing active show. Nothing was changed.");
  return { schemaVersion: NAMED_SHOWS_SCHEMA_VERSION, activeId: doc.activeId, shows };
}

function payloadFromUnknown(value: unknown): ShowPayload {
  const payload = emptyShowPayload();
  if (!value || typeof value !== "object" || Array.isArray(value)) return payload;
  const show = value as Record<string, unknown>;
  const departments = show.departments && typeof show.departments === "object" && !Array.isArray(show.departments)
    ? show.departments as Record<string, unknown>
    : {};
  for (const id of SHOW_DEPARTMENT_IDS) {
    if (departments[id] !== undefined) payload.departments[id] = departments[id];
  }
  if (show.issues !== undefined) payload.issues = show.issues;
  return payload;
}

function serializeRegistry(registry: NamedShowsRegistry): string {
  return JSON.stringify({
    schemaVersion: NAMED_SHOWS_SCHEMA_VERSION,
    activeId: registry.activeId,
    shows: registry.shows.map(show => ({
      id: show.id,
      name: show.name,
      updatedAt: show.updatedAt,
      show: clonePayload(show.show),
      records: cloneRecords(show.records),
    })),
  });
}

function writeRegistry(storage: Store, registry: NamedShowsRegistry) {
  writeKey(storage, NAMED_SHOWS_KEY, serializeRegistry(registry));
}

function snapshotLive(storage: Store): { records: ShowRecords; show: ShowPayload } {
  const records = liveShowRecords(storage);
  return { records, show: payloadFromRecords(records) };
}

/* Every key a switch can touch, as it was. */
const switchState = (storage: Store) => Object.fromEntries([...LIVE_KEYS, ...DRAFT_KEYS, NAMED_SHOWS_KEY].map(key => [key, storage.getItem(key)]));

function applyRecords(storage: Store, records: ShowRecords) {
  const before = switchState(storage);
  try {
    for (const key of LIVE_KEYS) writeKey(storage, key, records[key] ?? null);
    for (const key of DRAFT_KEYS) writeKey(storage, key, null);
  } catch (error) {
    rollBack(storage, before);
    throw error instanceof Error ? error : new Error("The named show could not be opened. Saved departments were left as they were.");
  }
}

/* Point the registry at a show and load its departments, or change neither. A
   registry left pointing at a show whose departments never loaded would have that
   show overwritten by the next sync. */
function activateShow(storage: Store, registry: NamedShowsRegistry, records: ShowRecords) {
  const before = switchState(storage);
  try {
    writeRegistry(storage, registry);
    applyRecords(storage, records);
  } catch (error) {
    rollBack(storage, before);
    throw error;
  }
}

function replaceShow(registry: NamedShowsRegistry, next: NamedShow): NamedShowsRegistry {
  return {
    ...registry,
    shows: registry.shows.map(show => show.id === next.id ? next : show),
  };
}

export function readNamedShows(storage: Reader): NamedShowsRegistry | null {
  return parseRegistry(readRaw(storage, NAMED_SHOWS_KEY));
}

export function activeNamedShow(storage: Reader): NamedShow | null {
  const registry = readNamedShows(storage);
  return registry?.shows.find(show => show.id === registry.activeId) || null;
}

export function activeShowName(storage: Reader): string {
  return activeNamedShow(storage)?.name || DEFAULT_SHOW_NAME;
}

function migratedName(records: ShowRecords, show: ShowPayload): string {
  return showNameOf(show) || DEFAULT_SHOW_NAME;
}

/* Create the registry from whatever this browser already saved, without
   rewriting the live department keys. */
export function migrateNamedShows(storage: Store, at?: string): NamedShowsRegistry {
  const existing = readNamedShows(storage);
  if (existing) return existing;
  const stamp = nowIso(at);
  const { records, show } = snapshotLive(storage);
  const initial = showFromRecords(records, migratedName(records, show), stamp);
  const registry: NamedShowsRegistry = {
    schemaVersion: NAMED_SHOWS_SCHEMA_VERSION,
    activeId: initial.id,
    shows: [initial],
  };
  writeRegistry(storage, registry);
  return registry;
}

/* Live keys win for the active show: packs, calculators, All issues and
   single-department import all write those keys. */
export function syncActiveShowFromLive(storage: Store, at?: string): NamedShowsRegistry {
  const registry = migrateNamedShows(storage, at);
  const live = liveShowRecords(storage);
  const active = registry.shows.find(show => show.id === registry.activeId)!;
  if (!recordsHaveData(live) && recordsHaveData(active.records)) {
    applyRecords(storage, active.records);
    return registry;
  }
  if (snapshotEquals(live, active.records)) return registry;
  const show = payloadFromRecords(live);
  const next: NamedShow = {
    ...active,
    name: active.name === DEFAULT_SHOW_NAME ? migratedName(live, show) : active.name,
    updatedAt: nowIso(at),
    show,
    records: live,
  };
  const updated = replaceShow(registry, next);
  writeRegistry(storage, updated);
  return updated;
}

export function ensureNamedShows(storage: Store, at?: string): NamedShowsRegistry {
  try { return syncActiveShowFromLive(storage, at); }
  catch {
    return {
      schemaVersion: NAMED_SHOWS_SCHEMA_VERSION,
      activeId: "",
      shows: [],
    };
  }
}

function uniqueName(registry: NamedShowsRegistry, wanted: string): string {
  const base = cleanShowName(wanted);
  if (!registry.shows.some(show => show.name === base)) return base;
  for (let n = 2; n < 1000; n++) {
    const next = cleanShowName(`${base} ${n}`);
    if (!registry.shows.some(show => show.name === next)) return next;
  }
  return cleanShowName(`${base} ${newId().slice(0, 8)}`);
}

export function createNamedShow(storage: Store, name?: string, at?: string): NamedShow {
  const registry = syncActiveShowFromLive(storage, at);
  const stamp = nowIso(at);
  const created = showFromRecords({}, uniqueName(registry, name || DEFAULT_SHOW_NAME), stamp);
  const next: NamedShowsRegistry = {
    schemaVersion: NAMED_SHOWS_SCHEMA_VERSION,
    activeId: created.id,
    shows: [...registry.shows, created],
  };
  activateShow(storage, next, created.records);
  return created;
}

export function duplicateNamedShow(storage: Store, name?: string, at?: string): NamedShow {
  const registry = syncActiveShowFromLive(storage, at);
  const active = registry.shows.find(show => show.id === registry.activeId)!;
  const stamp = nowIso(at);
  const copyName = uniqueName(registry, name || `Copy of ${active.name}`);
  const created: NamedShow = {
    id: newId(),
    name: copyName,
    updatedAt: stamp,
    show: clonePayload(active.show),
    records: cloneRecords(active.records),
  };
  const next: NamedShowsRegistry = {
    schemaVersion: NAMED_SHOWS_SCHEMA_VERSION,
    activeId: created.id,
    shows: [...registry.shows, created],
  };
  activateShow(storage, next, created.records);
  return created;
}

export function switchNamedShow(storage: Store, id: string, at?: string): NamedShow {
  const registry = syncActiveShowFromLive(storage, at);
  const target = registry.shows.find(show => show.id === id);
  if (!target) fail("That show is not in this browser. Nothing was changed.");
  if (target.id === registry.activeId) return target;
  const next: NamedShowsRegistry = { ...registry, activeId: target.id };
  activateShow(storage, next, target.records);
  return target;
}

export function renameNamedShow(storage: Store, name: string, id?: string, at?: string): NamedShow {
  const registry = syncActiveShowFromLive(storage, at);
  const targetId = id || registry.activeId;
  const target = registry.shows.find(show => show.id === targetId);
  if (!target) fail("That show is not in this browser. Nothing was changed.");
  const nextName = cleanShowName(name, "");
  if (!nextName) fail("A show needs a name. Nothing was changed.");
  const next: NamedShow = { ...target, name: nextName, updatedAt: nowIso(at) };
  writeRegistry(storage, replaceShow(registry, next));
  return next;
}

export function adoptLiveShow(storage: Store, name?: string, at?: string): NamedShow {
  const registry = syncActiveShowFromLive(storage, at);
  const live = liveShowRecords(storage);
  const active = registry.shows.find(show => show.id === registry.activeId)!;
  const show = payloadFromRecords(live);
  const next: NamedShow = {
    ...active,
    name: name ? cleanShowName(name, active.name) : active.name,
    updatedAt: nowIso(at),
    show,
    records: live,
  };
  writeRegistry(storage, replaceShow(registry, next));
  return next;
}

/* Restore a whole-show file into the active show. The live departments and the
   named-show copy change together or not at all. */
export function restoreActiveShow(storage: Store, bundle: ShowBundle, at?: string): NamedShow {
  const before = Object.fromEntries([...LIVE_KEYS, ...DRAFT_KEYS, NAMED_SHOWS_KEY].map(key => [key, storage.getItem(key)]));
  try {
    applyShowRestore(bundle, storage);
    return adoptLiveShow(storage, bundle.showName, at);
  } catch (error) {
    rollBack(storage, before);
    throw error;
  }
}

export function namedShowKeepsGlobals(): readonly string[] {
  return SHOW_GLOBAL_KEYS;
}

export type { ShowDepartmentId, ShowPayload };
