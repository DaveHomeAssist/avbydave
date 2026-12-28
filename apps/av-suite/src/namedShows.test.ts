import { describe, expect, it } from "vitest";
import {
  adoptLiveShow,
  createNamedShow,
  duplicateNamedShow,
  liveShowRecords,
  migrateNamedShows,
  NAMED_SHOWS_KEY,
  payloadFromRecords,
  renameNamedShow,
  switchNamedShow,
  syncActiveShowFromLive,
} from "./namedShows";
import { applyShowRestore, buildShowBundle, exportShowBundle, parseShowBundle, serializeShowBundle } from "./showBundle";

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.has(key) ? data.get(key)! : null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
    dump: () => Object.fromEntries(data),
  };
}

const showOps = { schema: "system-by-dave.show-ops.v1", show: "River Gala", date: "2026-12-28", notes: "Keep every field", rooms: [], crew: [], tasks: [], roomCheckSources: [], taskBoardSources: [], crewCallSources: [] };
const audio = { schema: "system-by-dave.av-audio.v1", title: "River Gala audio", channels: [], speakers: [], imports: [] };
const video = {
  schema: "system-by-dave.av-video.v1", id: "video-1", title: "River Gala video", meta: { venue: "Hall A" },
  routes: [], modules: { patch: true, checks: true, backups: true, displays: true, cameras: true, playback: true },
  displays: [], shots: [], cues: [], imports: [], graphDevices: [], graphPositions: {},
};
const lighting = { schema: "system-by-dave.av-lighting.v1", meta: { showName: "River Gala lights", venue: "Hall A", lead: "Pat" }, items: [] };
const calculator = { v: 1, delayDistance: 123, extraField: "keep-me" };
const issues = { version: 1, items: [{ id: "i1", title: "Dock power", severity: "blocking", status: "issue", owner: "Sam" }] };

const legacy = {
  "sbd.showOps.document.v1": JSON.stringify(showOps),
  "sbd.avAudio.v1": JSON.stringify(audio),
  "sbd.avVideo.v1": JSON.stringify(video),
  "sbd.avLighting.v1": JSON.stringify(lighting),
  "avCalculator.v1": JSON.stringify(calculator),
  "sbd.avSuite.issues.v1": JSON.stringify(issues),
  "av-theme-mode.v1": "light",
  "sbd.avSuite.job.v1": "job-1",
  "sbd.avSuite.layout.v1": "{\"viewId\":\"suite:workspace\"}",
};

describe("named shows", () => {
  it("migrates existing single-plan data without losing a field and leaves preferences out", () => {
    const storage = memory(legacy);
    const registry = migrateNamedShows(storage, "2026-12-28T05:00:00.000Z");
    expect(registry.schemaVersion).toBe(1);
    expect(registry.shows).toHaveLength(1);
    expect(registry.shows[0].name).toBe("River Gala");
    expect(registry.shows[0].show.departments["show-ops"]).toEqual(showOps);
    expect(registry.shows[0].show.departments.audio).toEqual(audio);
    expect(registry.shows[0].show.departments.video).toEqual(video);
    expect(registry.shows[0].show.departments.lighting).toEqual(lighting);
    expect(registry.shows[0].show.departments.calculator).toEqual(calculator);
    expect(registry.shows[0].show.issues).toEqual(issues);
    expect(storage.getItem("sbd.showOps.document.v1")).toBe(legacy["sbd.showOps.document.v1"]);
    expect(storage.getItem("sbd.avAudio.v1")).toBe(legacy["sbd.avAudio.v1"]);
    expect(storage.getItem("sbd.avVideo.v1")).toBe(legacy["sbd.avVideo.v1"]);
    expect(storage.getItem("avCalculator.v1")).toBe(legacy["avCalculator.v1"]);
    expect(storage.getItem("sbd.avSuite.issues.v1")).toBe(legacy["sbd.avSuite.issues.v1"]);
    expect(storage.getItem("av-theme-mode.v1")).toBe("light");
    expect(storage.getItem("sbd.avSuite.job.v1")).toBe("job-1");
    expect(storage.getItem("sbd.avSuite.layout.v1")).toBe(legacy["sbd.avSuite.layout.v1"]);
    const stored = JSON.parse(storage.getItem(NAMED_SHOWS_KEY)!);
    expect(stored.shows[0].records["sbd.avVideo.v1"]).toBe(legacy["sbd.avVideo.v1"]);
    expect(JSON.stringify(stored)).not.toContain("av-theme-mode");
    expect(JSON.stringify(stored)).not.toContain("sbd.avSuite.job");
    expect(JSON.stringify(stored)).not.toContain("sbd.avSuite.layout");
  });

  it("keeps live keys in sync after a department save", () => {
    const storage = memory(legacy);
    migrateNamedShows(storage, "2026-12-28T05:00:00.000Z");
    const nextVideo = { ...video, title: "River Gala video saved" };
    storage.setItem("sbd.avVideo.v1", JSON.stringify(nextVideo));
    const registry = syncActiveShowFromLive(storage, "2026-12-28T06:00:00.000Z");
    expect(registry.shows[0].show.departments.video).toEqual(nextVideo);
    expect(registry.shows[0].records["sbd.avVideo.v1"]).toBe(JSON.stringify(nextVideo));
  });

  it("creates a fresh show, duplicates the active show, and isolates switches", () => {
    const storage = memory(legacy);
    migrateNamedShows(storage, "2026-12-28T05:00:00.000Z");
    const created = createNamedShow(storage, "Second hall", "2026-12-28T06:00:00.000Z");
    expect(created.name).toBe("Second hall");
    expect(storage.getItem("sbd.showOps.document.v1")).toBeNull();
    expect(storage.getItem("sbd.avVideo.v1")).toBeNull();
    expect(storage.getItem("sbd.avSuite.issues.v1")).toBeNull();
    expect(storage.getItem("avCalculator.v1")).toBeNull();
    expect(storage.getItem("av-theme-mode.v1")).toBe("light");

    const secondOps = { ...showOps, show: "Second hall", notes: "Only this show" };
    storage.setItem("sbd.showOps.document.v1", JSON.stringify(secondOps));
    syncActiveShowFromLive(storage, "2026-12-28T06:10:00.000Z");

    const copy = duplicateNamedShow(storage, undefined, "2026-12-28T06:20:00.000Z");
    expect(copy.name).toBe("Copy of Second hall");
    expect(JSON.parse(storage.getItem("sbd.showOps.document.v1")!)).toEqual(secondOps);

    const first = JSON.parse(storage.getItem(NAMED_SHOWS_KEY)!).shows.find((show: { name: string }) => show.name === "River Gala");
    switchNamedShow(storage, first.id, "2026-12-28T06:30:00.000Z");
    expect(JSON.parse(storage.getItem("sbd.showOps.document.v1")!)).toEqual(showOps);
    expect(JSON.parse(storage.getItem("sbd.avVideo.v1")!)).toEqual(video);
    expect(JSON.parse(storage.getItem("avCalculator.v1")!)).toEqual(calculator);
    expect(JSON.parse(storage.getItem("sbd.avSuite.issues.v1")!)).toEqual(issues);

    switchNamedShow(storage, created.id, "2026-12-28T06:40:00.000Z");
    expect(JSON.parse(storage.getItem("sbd.showOps.document.v1")!)).toEqual(secondOps);
    expect(storage.getItem("sbd.avVideo.v1")).toBeNull();
    expect(storage.getItem("av-theme-mode.v1")).toBe("light");
  });

  it("renames the active show without touching department data", () => {
    const storage = memory(legacy);
    migrateNamedShows(storage);
    const renamed = renameNamedShow(storage, "  Friday   gala  ");
    expect(renamed.name).toBe("Friday gala");
    expect(storage.getItem("sbd.showOps.document.v1")).toBe(legacy["sbd.showOps.document.v1"]);
  });

  it("exports and restores the active named show through the Q-018 bundle", () => {
    const storage = memory(legacy);
    const original = migrateNamedShows(storage, "2026-12-28T05:00:00.000Z").shows[0];
    renameNamedShow(storage, "River Gala named");
    const bundle = exportShowBundle(storage, "2026-12-28T07:00:00.000Z");
    expect(bundle.show.departments.video).toEqual(video);
    expect(bundle.show.issues).toEqual(issues);
    const parsed = parseShowBundle(serializeShowBundle({ ...bundle, showName: "River Gala named" }));
    expect(parsed.showName).toBe("River Gala named");

    createNamedShow(storage, "Empty target");
    applyShowRestore(parsed, storage);
    adoptLiveShow(storage, parsed.showName, "2026-12-28T07:10:00.000Z");
    expect(JSON.parse(storage.getItem("sbd.avAudio.v1")!)).toEqual(audio);
    expect(JSON.parse(storage.getItem("sbd.avSuite.issues.v1")!)).toEqual(issues);
    const active = JSON.parse(storage.getItem(NAMED_SHOWS_KEY)!);
    const current = active.shows.find((show: { id: string }) => show.id === active.activeId);
    expect(current.name).toBe("River Gala named");
    expect(current.show.departments.lighting).toEqual(lighting);
    expect(payloadFromRecords(liveShowRecords(storage)).departments.calculator).toEqual(calculator);

    switchNamedShow(storage, original.id);
    expect(JSON.parse(storage.getItem("sbd.showOps.document.v1")!)).toEqual(showOps);
  });

  it("builds a whole-show bundle from a named-show payload", () => {
    const storage = memory(legacy);
    const registry = migrateNamedShows(storage);
    const bundle = buildShowBundle(registry.shows[0].show, "2026-12-28T05:00:00.000Z");
    expect(bundle.show.departments["show-ops"]).toEqual(showOps);
    expect(bundle.showName).toBe("River Gala");
  });
});
