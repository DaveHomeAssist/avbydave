import { describe, expect, it } from "vitest";
import { cueGaps, cueText, showControlCues } from "./cueLinks";
import { emptyDocument, parseDocument } from "./model";
import { newPlayback, newShot, playbackGaps, shotGaps } from "./sequences";

const run = JSON.stringify({ schema: "system-by-dave.show-control.v1", version: 1, title: "Gala", cues: [{ id: "cue-1", number: "1", action: "House to half" }, { id: "cue-2", number: "", action: "Walk-in video" }, { number: "9" }, null], current: 0, held: false, notes: "", events: [] });
describe("cue links to Show Control", () => {
  it("reads the saved run's cues and nothing else", () => {
    const cues = showControlCues(run)!;
    expect(cues).toEqual([{ id: "cue-1", number: "1", label: "House to half" }, { id: "cue-2", number: "", label: "Walk-in video" }]);
    expect(cues.map(cueText)).toEqual(["1 · House to half", "Walk-in video"]);
    expect(showControlCues(null)).toBeNull();
    expect(showControlCues("{bad")).toBeNull();
    expect(showControlCues(JSON.stringify({ schema: "other", cues: [] }))).toBeNull();
  });
  it("flags a link only when a saved run no longer has the cue", () => {
    const cues = showControlCues(run);
    expect(cueGaps({ cueId: "cue-1" }, cues)).toEqual([]);
    expect(cueGaps({ cueId: "cue-7" }, cues)).toEqual(["Linked cue was removed"]);
    expect(cueGaps({ cueId: "cue-7" }, null)).toEqual([]);
    expect(cueGaps({}, cues)).toEqual([]);
    expect(shotGaps({ ...newShot(), camera: "1", subject: "Host", cueId: "cue-7" }, [], cues)).toEqual(["Linked cue was removed"]);
    expect(playbackGaps({ ...newPlayback(), file: "a.mov", destination: "IMAG", cueId: "cue-7" }, [], cues)).toEqual(["Linked cue was removed"]);
    expect(shotGaps({ ...newShot(), camera: "1", subject: "Host", cueId: "cue-7" }, [])).toEqual([]);
  });
  it("keeps plans without cue links unchanged and round trips a link", () => {
    const old = { ...emptyDocument(), shots: [{ ...newShot(), cue: "LX 12" }], cues: [newPlayback()] };
    const loaded = parseDocument(JSON.stringify(old));
    expect(loaded.shots).toEqual(old.shots);
    expect("cueId" in loaded.shots[0]).toBe(false);
    const linked = parseDocument(JSON.stringify({ ...old, shots: [{ ...old.shots[0], cueId: "cue-1" }] }));
    expect(linked.shots[0].cueId).toBe("cue-1");
    expect(linked.shots[0].cue).toBe("LX 12");
  });
});
