import { describe, expect, it } from "vitest";
import { parseDoc as parseAudio } from "../../av-audio/src/model";
import { parseDocument as parseVideo } from "../../av-video/src/model";
import { parseDocument as parseShowOps } from "../../show-ops/src/model";
import {
  applyExampleShow,
  consoleHasSavedWork,
  EXAMPLE_SHOW_DATE,
  EXAMPLE_SHOW_NAME,
  EXAMPLE_SHOW_VENUE,
  exampleAudio,
  exampleShowBundle,
  exampleShowOps,
  exampleShowPayload,
  exampleVideo,
  previewExampleShowLoad,
  validateExampleShow,
} from "./exampleShow";
import {
  activeNamedShow,
  createNamedShow,
  migrateNamedShows,
  NAMED_SHOWS_KEY,
  switchNamedShow,
} from "./namedShows";
import {
  applyShowRestore,
  exportShowBundle,
  parseShowBundle,
  serializeShowBundle,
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

const savedOps = { schema: "system-by-dave.show-ops.v1", show: "Saved hall", date: "2026-12-28", notes: "Keep this", rooms: [], crew: [], tasks: [], roomCheckSources: [], taskBoardSources: [], crewCallSources: [] };

describe("linked example show", () => {
  it("validates Show Ops, Audio and Video schemas and keeps one fictional identity", () => {
    const checked = validateExampleShow();
    expect(parseShowOps(exampleShowOps()).show).toBe(EXAMPLE_SHOW_NAME);
    expect(parseAudio(exampleAudio()).title).toBe(EXAMPLE_SHOW_NAME);
    expect(parseVideo(JSON.stringify(exampleVideo())).title).toBe(EXAMPLE_SHOW_NAME);
    expect(checked.showOps.date).toBe(EXAMPLE_SHOW_DATE);
    expect(checked.showOps.notes).toContain(EXAMPLE_SHOW_VENUE);
    expect(checked.video.meta.venue).toBe(EXAMPLE_SHOW_VENUE);
    expect(checked.video.meta.showDate).toBe(EXAMPLE_SHOW_DATE);
    expect(checked.showOps.rooms.map(room => room.name)).toEqual(["Main floor", "Mix position", "Camera booth"]);
    expect(checked.audio.channels.map(row => row.source)).toEqual([
      "Host mic", "Band kick", "Band snare", "Band bass DI", "Band keys L", "Band keys R", "Playback L", "Playback R",
    ]);
    expect(checked.video.routes.map(route => route.source)).toEqual(["Camera 1", "Camera 2", "Playback laptop"]);
    expect(checked.video.displays.map(item => item.display)).toEqual(["IMAG left", "IMAG right"]);
    expect(checked.video.shots.map(shot => shot.camera)).toEqual(["Camera 1", "Camera 2"]);
    expect(checked.video.cues[0]?.file).toBe("northline-sting.mov");
    const blob = JSON.stringify(exampleShowPayload());
    expect(blob).not.toMatch(/Frozen|WST|FMP|Walnut/i);
    expect(checked.bundle.showName).toBe(EXAMPLE_SHOW_NAME);
    expect(checked.bundle.show.departments["show-ops"]).toEqual(exampleShowOps());
    expect(checked.bundle.show.departments.audio).toEqual(exampleAudio());
    expect(checked.bundle.show.departments.video).toEqual(exampleVideo());
  });

  it("treats an empty console as having no saved department work", () => {
    expect(consoleHasSavedWork(memory({ "av-theme-mode.v1": "dark", [NAMED_SHOWS_KEY]: "{}" }))).toBe(false);
    expect(consoleHasSavedWork(memory({ "sbd.showOps.document.v1": JSON.stringify(savedOps) }))).toBe(true);
    expect(consoleHasSavedWork(memory({ "sbd.avVideo.draft.v1": "{}" }))).toBe(true);
  });

  it("loads into named shows, whole-show export and restore, and department documents", () => {
    const storage = memory({ "av-theme-mode.v1": "light" });
    migrateNamedShows(storage, "2027-03-14T12:00:00.000Z");
    applyExampleShow(storage, "2027-03-14T12:05:00.000Z");
    expect(JSON.parse(storage.getItem("sbd.showOps.document.v1")!).show).toBe(EXAMPLE_SHOW_NAME);
    expect(JSON.parse(storage.getItem("sbd.avAudio.v1")!).title).toBe(EXAMPLE_SHOW_NAME);
    expect(JSON.parse(storage.getItem("sbd.avVideo.v1")!).meta.venue).toBe(EXAMPLE_SHOW_VENUE);
    expect(storage.getItem("av-theme-mode.v1")).toBe("light");
    const active = activeNamedShow(storage);
    expect(active?.name).toBe(EXAMPLE_SHOW_NAME);
    expect(active?.show.departments.audio).toEqual(exampleAudio());

    const exported = exportShowBundle(storage, "2027-03-14T12:10:00.000Z");
    expect(exported.showName).toBe(EXAMPLE_SHOW_NAME);
    const parsed = parseShowBundle(serializeShowBundle(exported));
    expect(parsed.show.departments.video).toEqual(exampleVideo());

    createNamedShow(storage, "Empty target", "2027-03-14T12:15:00.000Z");
    expect(storage.getItem("sbd.showOps.document.v1")).toBeNull();
    applyShowRestore(parsed, storage);
    expect(JSON.parse(storage.getItem("sbd.avAudio.v1")!).channels).toHaveLength(8);

    const first = JSON.parse(storage.getItem(NAMED_SHOWS_KEY)!).shows.find((show: { name: string }) => show.name === EXAMPLE_SHOW_NAME);
    switchNamedShow(storage, first.id, "2027-03-14T12:20:00.000Z");
    expect(JSON.parse(storage.getItem("sbd.showOps.document.v1")!).date).toBe(EXAMPLE_SHOW_DATE);
  });

  it("previews saved work that a confirmed load would replace", () => {
    const storage = memory({
      "sbd.showOps.document.v1": JSON.stringify(savedOps),
      "sbd.avLighting.v1": JSON.stringify({ schema: "system-by-dave.av-lighting.v1", meta: { showName: "Saved lights", venue: "", lead: "" }, items: [] }),
    });
    const preview = previewExampleShowLoad(storage);
    expect(preview.showName).toBe(EXAMPLE_SHOW_NAME);
    expect(preview.restoring.map(item => item.label)).toEqual(["Show Ops", "Audio", "Video"]);
    expect(preview.replacing.map(item => item.label)).toEqual(["Show Ops", "Lighting"]);
    expect(preview.items.find(item => item.id === "show-ops")?.savedSummary).toContain("Saved hall");
    expect(exampleShowBundle().kind).toBe("avbydave.show");
  });
});
