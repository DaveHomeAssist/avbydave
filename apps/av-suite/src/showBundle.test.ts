import { describe, expect, it } from "vitest";
import {
  applyShowRestore,
  buildShowBundle,
  detectDepartmentFile,
  exportShowBundle,
  parseShowBundle,
  previewShowRestore,
  serializeShowBundle,
  SHOW_BUNDLE_FILE,
  SHOW_KIND,
  SHOW_SCHEMA_VERSION,
  type ShowPayload,
} from "./showBundle";

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.has(key) ? data.get(key)! : null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
    dump: () => Object.fromEntries(data),
  };
}

const showOps = { schema: "system-by-dave.show-ops.v1", show: "River Gala", date: "2026-12-28", notes: "", rooms: [], crew: [], tasks: [], roomCheckSources: [], taskBoardSources: [], crewCallSources: [] };
const audio = { schema: "system-by-dave.av-audio.v1", title: "River Gala audio", channels: [], speakers: [], imports: [] };
const video = {
  schema: "system-by-dave.av-video.v1", id: "video-1", title: "River Gala video", meta: {},
  routes: [], modules: { patch: true, checks: true, backups: true, displays: true, cameras: true, playback: true },
  displays: [], shots: [], cues: [], imports: [], graphDevices: [], graphPositions: {},
};
const lighting = { schema: "system-by-dave.av-lighting.v1", meta: { showName: "River Gala lights", venue: "", lead: "" }, items: [] };
const issues = { version: 1, items: [{ id: "i1", title: "Dock power", severity: "blocking", status: "issue" }] };

const savedShow = {
  "sbd.showOps.document.v1": JSON.stringify(showOps),
  "sbd.avAudio.v1": JSON.stringify(audio),
  "sbd.avVideo.v1": JSON.stringify(video),
  "sbd.avLighting.v1": JSON.stringify(lighting),
  "sbd.avSuite.issues.v1": JSON.stringify(issues),
  "av-theme-mode.v1": "light",
  "sbd.avSuite.job.v1": "job-1",
};

describe("whole-show bundle", () => {
  it("serializes saved departments and leaves global preferences out", () => {
    const storage = memory(savedShow);
    const bundle = exportShowBundle(storage, "2026-12-28T05:00:00.000Z");
    expect(bundle.kind).toBe(SHOW_KIND);
    expect(bundle.schemaVersion).toBe(SHOW_SCHEMA_VERSION);
    expect(bundle.exportedAt).toBe("2026-12-28T05:00:00.000Z");
    expect(bundle.showName).toBe("River Gala");
    expect(bundle.show.departments["show-ops"]).toEqual(showOps);
    expect(bundle.show.departments.audio).toEqual(audio);
    expect(bundle.show.departments.video).toEqual(video);
    expect(bundle.show.departments.lighting).toEqual(lighting);
    expect(bundle.show.issues).toEqual(issues);
    expect(bundle.show.departments.calculator).toBeUndefined();
    const raw = serializeShowBundle(bundle);
    expect(raw).toContain(`"kind": "${SHOW_KIND}"`);
    expect(raw).not.toContain("av-theme-mode");
    expect(raw).not.toContain("sbd.avSuite.job");
    expect(parseShowBundle(raw).show.departments.audio).toEqual(audio);
  });

  it("refuses to export when nothing is saved, and when a saved plan is unreadable", () => {
    expect(() => exportShowBundle(memory({ "av-theme-mode.v1": "dark" }))).toThrow(/Nothing saved to export/);
    expect(() => exportShowBundle(memory({ "sbd.avVideo.v1": "{broken" }))).toThrow(/Saved Video data is not valid JSON/);
  });

  it("rejects invalid files without treating department backups as a whole show", () => {
    expect(() => parseShowBundle("")).toThrow(/Nothing was changed/);
    expect(() => parseShowBundle("{")).toThrow(/not valid JSON/);
    expect(() => parseShowBundle(JSON.stringify({ kind: SHOW_KIND, schemaVersion: 2, exportedAt: "2026-12-28T05:00:00.000Z", show: { departments: {}, issues: null } }))).toThrow(/unsupported version/);
    expect(() => parseShowBundle(JSON.stringify(showOps))).toThrow(/Show Ops backup/);
    expect(detectDepartmentFile(JSON.stringify(showOps))).toBe("Show Ops");
    expect(() => parseShowBundle(JSON.stringify({
      kind: SHOW_KIND, schemaVersion: 1, exportedAt: "2026-12-28T05:00:00.000Z",
      show: { departments: { video: { schema: "nope" } }, issues: null },
    }))).toThrow(/Video data/);
    expect(() => parseShowBundle(JSON.stringify({
      kind: SHOW_KIND, schemaVersion: 1, exportedAt: "2026-12-28T05:00:00.000Z",
      show: { departments: { mystery: {} }, issues: null },
    }))).toThrow(/unknown department/);
  });

  it("previews what the file restores and what saved data it will replace", () => {
    const incoming = buildShowBundle({
      departments: { "show-ops": showOps, audio, video },
      issues,
    } satisfies ShowPayload, "2026-12-28T05:00:00.000Z");
    const storage = memory({
      "sbd.showOps.document.v1": JSON.stringify({ ...showOps, show: "Old hall" }),
      "sbd.avLighting.v1": JSON.stringify(lighting),
      "av-theme-mode.v1": "dark",
    });
    const preview = previewShowRestore(incoming, storage);
    expect(preview.showName).toBe("River Gala");
    expect(preview.restoring.map(item => item.label)).toEqual(["Show Ops", "Audio", "Video", "All issues"]);
    expect(preview.replacing.map(item => item.label)).toEqual(["Show Ops", "Lighting"]);
    expect(preview.items.find(item => item.id === "show-ops")).toMatchObject({ action: "replace", inFile: true, savedHere: true });
    expect(preview.items.find(item => item.id === "audio")).toMatchObject({ action: "restore", inFile: true, savedHere: false });
    expect(preview.items.find(item => item.id === "lighting")).toMatchObject({ action: "clear", inFile: false, savedHere: true });
    expect(preview.items.find(item => item.id === "show-ops")?.incomingSummary).toContain("River Gala");
    expect(preview.items.find(item => item.id === "show-ops")?.savedSummary).toContain("Old hall");
    expect(preview.items.find(item => item.id === "lighting")?.savedSummary).toContain("River Gala lights");
  });

  it("applies a restore, clears missing departments and drafts, and keeps theme", () => {
    const storage = memory({
      ...savedShow,
      "sbd.showOps.document.v1": JSON.stringify({ ...showOps, show: "Old hall" }),
      "sbd.shop.v1": JSON.stringify({ schema: "system-by-dave.shop.v1", name: "Old shop", items: [] }),
      "sbd.avVideo.draft.v1": JSON.stringify({ stale: true }),
    });
    const bundle = parseShowBundle(serializeShowBundle(buildShowBundle({
      departments: { "show-ops": showOps, audio, video, lighting },
      issues,
    }, "2026-12-28T05:00:00.000Z")));
    applyShowRestore(bundle, storage);
    expect(JSON.parse(storage.getItem("sbd.showOps.document.v1")!)).toEqual(showOps);
    expect(JSON.parse(storage.getItem("sbd.avAudio.v1")!)).toEqual(audio);
    expect(JSON.parse(storage.getItem("sbd.avVideo.v1")!)).toEqual(video);
    expect(JSON.parse(storage.getItem("sbd.avLighting.v1")!)).toEqual(lighting);
    expect(JSON.parse(storage.getItem("sbd.avSuite.issues.v1")!)).toEqual(issues);
    expect(storage.getItem("sbd.shop.v1")).toBeNull();
    expect(storage.getItem("sbd.avVideo.draft.v1")).toBeNull();
    expect(storage.getItem("av-theme-mode.v1")).toBe("light");
    expect(storage.getItem("sbd.avSuite.job.v1")).toBe("job-1");
  });

  it("names the download file used by restore", () => {
    expect(SHOW_BUNDLE_FILE).toBe("av-show.json");
  });
});
