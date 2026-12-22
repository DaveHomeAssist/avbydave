import { describe, expect, it } from "vitest";
import { collectIssues, railIssueCounts, severityOf } from "../../shared/av-console/issues";
import { addStandalone, mergeIssueLists, parseStandalone, readStandalone, removeStandalone, resolveStandalone, standaloneIssues, STANDALONE_KEY, writeStandalone } from "./standaloneIssues";
import { videoIssues } from "../../av-video/src/issues";
import { audioIssues } from "../../av-audio/src/issues";
import { lightingIssues } from "../../av-lighting/src/issues";
import { infrastructureIssues } from "../../infrastructure/src/issues";
import { shopIssues } from "../../the-shop/src/issues";
import { showControlIssues } from "../../show-control/src/issues";
import { showOpsIssues } from "../../show-ops/src/issues";
import { frontOfficeIssues } from "../../front-office/src/issues";
import { INPUT_STATUSES, LINE_CHECK_STATUSES, PATCH_STATUSES, SPEAKER_STATUSES } from "../../av-audio/src/model";
import { STATUSES as LIGHTING_STATUSES } from "../../../av-lighting/model.mjs";
import { STATUSES as SHOP_STATUSES } from "../../../the-shop/model.mjs";
import { TYPES } from "../../../infrastructure/model.mjs";
import { videoIssueSource } from "../../av-video/src/issues";
import { audioIssueSource } from "../../av-audio/src/issues";
import { lightingIssueSource } from "../../av-lighting/src/issues";
import { infrastructureIssueSource } from "../../infrastructure/src/issues";
import { shopIssueSource } from "../../the-shop/src/issues";
import { showControlIssueSource } from "../../show-control/src/issues";
import { showOpsIssueSource } from "../../show-ops/src/issues";
import { frontOfficeIssueSource } from "../../front-office/src/issues";
import { LIBRARY as VIDEO } from "../../av-video/src/pack";
import { LIBRARY as AUDIO } from "../../av-audio/src/pack";
import { LIBRARY as LIGHTING } from "../../av-lighting/src/model";
import { LIBRARY as INFRASTRUCTURE } from "../../infrastructure/src/model";
import { LIBRARY as SHOP } from "../../the-shop/src/model";
import { LIBRARY as SHOW_CONTROL } from "../../show-control/src/model";
import { LIBRARY as SHOW_OPS } from "../../show-ops/src/model";
import { LIBRARY as FRONT_OFFICE } from "../../front-office/src/model";

// The shell's pack list pulls in browser-only modules, so the same eight sources are listed here.
const PACKS = [
  { id: "audio", label: "Audio", library: AUDIO, issues: audioIssueSource },
  { id: "video", label: "Video", library: VIDEO, issues: videoIssueSource },
  { id: "lighting", label: "Lighting", library: LIGHTING, issues: lightingIssueSource },
  { id: "infrastructure", label: "Power, Network & Cable", library: INFRASTRUCTURE, issues: infrastructureIssueSource },
  { id: "show-control", label: "Show Control", library: SHOW_CONTROL, issues: showControlIssueSource },
  { id: "show-ops", label: "Show Ops", library: SHOW_OPS, issues: showOpsIssueSource },
  { id: "front-office", label: "Front Office", library: FRONT_OFFICE, issues: frontOfficeIssueSource },
  { id: "shop", label: "The Shop", library: SHOP, issues: shopIssueSource },
];

const summary = (rows: { title: string; severity: string; panel: string }[]) => rows.map(row => `${row.severity}|${row.panel}|${row.title}`);

describe("combined issues", () => {
  it("maps status words to two severities and ignores the rest", () => {
    expect(["issue", "Problem", " BLOCKED ", "hold"].map(severityOf)).toEqual(["blocking", "blocking", "blocking", "blocking"]);
    expect(["watch", "Waiting"].map(severityOf)).toEqual(["watch", "watch"]);
    expect(["ready", "planned", "", undefined, 3, "issues"].map(severityOf)).toEqual([null, null, null, null, null, null]);
  });
  it("Video: only rows marked issue, each pointing at its own panel", () => {
    const doc = { jobId: "j1", routes: [{ id: "r1", route: "CAM 1 → IMAG", status: "issue", notes: "No signal" }, { id: "r2", source: "Laptop", destination: "Screen", status: "patched" }], displays: [{ id: "d1", screen: "Center", status: "issue" }], shots: [{ id: "s1", number: "4", subject: "Podium", status: "issue" }], cues: [{ id: "c1", cue: "Walk in", status: "planned" }] };
    expect(summary(videoIssues(doc))).toEqual(["blocking|patch|CAM 1 → IMAG", "blocking|displays|Center", "blocking|cameras|4 Podium"]);
    expect(videoIssues(doc).every(issue => issue.jobId === "j1")).toBe(true);
  });
  it("Audio: every issue word in its four status lists is caught and no other word is", () => {
    const flagged = new Set(["problem", "issue"]);
    for (const [field, words] of [["inputStatus", INPUT_STATUSES], ["patchStatus", PATCH_STATUSES], ["lineCheckStatus", LINE_CHECK_STATUSES]] as const)
      for (const status of words) expect(audioIssues({ channels: [{ id: "c", channel: "7", source: "Keys", [field]: status }], speakers: [] }).length, `${field}:${status}`).toBe(flagged.has(status) ? 1 : 0);
    for (const status of Object.keys(SPEAKER_STATUSES)) expect(audioIssues({ channels: [], speakers: [{ id: "s", zone: "House L", status }] }).length, status).toBe(status === "issue" ? 1 : 0);
    expect(audioIssues({ channels: [{ id: "c", channel: "7", source: "Keys", inputStatus: "checked", lineCheckStatus: "issue", problem: "Buzz", tech: "Sam" }], speakers: [] })).toEqual([{ recordId: "c", title: "Ch 7 Keys", severity: "blocking", status: "issue", panel: "check", owner: "Sam", detail: "Buzz", jobId: undefined }]);
  });
  it("Lighting: only the issue status", () => {
    for (const status of LIGHTING_STATUSES) expect(lightingIssues({ items: [{ id: "f", unit: "12", fixture: "Spot", status }] }).length, status).toBe(status === "issue" ? 1 : 0);
  });
  it("Infrastructure: agrees with its own Issues panel, including computed problems", () => {
    for (const [type, spec] of Object.entries(TYPES)) for (const status of spec.status) expect(infrastructureIssues({ records: [{ id: "r", type, name: "A", status }] }).length, `${type}:${status}`).toBe(status === "issue" || (type === "cable" && ["pulled", "tested"].includes(status)) ? 1 : 0);
    expect(infrastructureIssues({ records: [{ id: "p", type: "power", name: "Dimmer feed", status: "ready", capacity: "20", draw: "24" }] })[0]).toMatchObject({ title: "Dimmer feed", panel: "power", detail: "Draw 24 A exceeds 20 A capacity" });
  });
  it("The Shop: hold blocks, a blocker note without hold is watched", () => {
    for (const status of SHOP_STATUSES) expect(shopIssues({ items: [{ id: "i", title: "Camera kit", status, blocker: "" }] }).length, status).toBe(status === "hold" ? 1 : 0);
    expect(summary(shopIssues({ items: [{ id: "a", title: "Truss", status: "working", blocker: "Waiting on pins" }, { id: "b", title: "Done kit", status: "ready", blocker: "old note" }] }))).toEqual(["watch|worklist|Truss"]);
  });
  it("Show Control: a held run and flagged cues", () => {
    expect(summary(showControlIssues({ held: true, cues: [{ id: "q1", number: "12", action: "Video roll", status: "issue" }, { id: "q2", number: "13", status: "ready" }] }))).toEqual(["blocking|deck|Show is on hold", "blocking|cues|Cue 12 Video roll"]);
    expect(showControlIssues({ held: false, cues: [] })).toEqual([]);
  });
  it("Show Ops: blocked rooms and open tasks with a blocker", () => {
    const doc = { rooms: [{ id: "r1", name: "Ballroom A", status: "Blocked", detail: "No power" }, { id: "r2", name: "Foyer", status: "Ready" }], tasks: [{ id: "t1", name: "Hang screen", status: "Open", blocker: "Lift not on site" }, { id: "t2", name: "Tape cables", status: "Done", blocker: "was blocked" }, { id: "t3", name: "Focus", status: "In progress" }], crew: [{ id: "c1", name: "Sam", status: "On site" }] };
    expect(summary(showOpsIssues(doc))).toEqual(["blocking|rooms|Ballroom A", "blocking|tasks|Hang screen"]);
  });
  it("Front Office: advance asks marked issue belong to their job", () => {
    const raw = JSON.stringify({ items: [{ id: "a1", ask: "Confirm 3 phase power", status: "issue", owner: "Venue", details: "Only single phase" }, { id: "a2", ask: "Load in time", status: "confirmed" }] });
    expect(frontOfficeIssues({ jobs: [{ id: "j1", name: "Spring Gala", sourceAdvance: { raw } }, { id: "j2", name: "No advance" }, { id: "j3", name: "Damaged", sourceAdvance: { raw: "{" } }] })).toEqual([{ recordId: "j1:a1", title: "Spring Gala: Confirm 3 phase power", severity: "blocking", status: "issue", owner: "Venue", detail: "Only single phase", panel: "jobs", jobId: "j1" }]);
  });
  it("every mapper points at a panel its application really has", () => {
    const panels = new Map(PACKS.map(pack => [pack.id, pack.library.map(def => def.type)]));
    const cases: [string, { panel: string }[]][] = [
      ["video", videoIssues({ routes: [{ status: "issue" }], displays: [{ status: "issue" }], shots: [{ status: "issue" }], cues: [{ status: "issue" }] })],
      ["audio", audioIssues({ channels: [{ inputStatus: "problem" }, { patchStatus: "issue" }, { lineCheckStatus: "issue" }], speakers: [{ status: "issue" }] })],
      ["lighting", lightingIssues({ items: [{ status: "issue" }] })],
      ["infrastructure", infrastructureIssues({ records: ["power", "network", "cable"].map(type => ({ type, status: "issue" })) })],
      ["shop", shopIssues({ items: [{ status: "hold" }] })],
      ["show-control", showControlIssues({ held: true, cues: [{ status: "issue" }] })],
      ["show-ops", showOpsIssues({ rooms: [{ status: "Blocked" }], tasks: [{ status: "Open", blocker: "x" }], crew: [{ status: "problem" }] })],
      ["front-office", frontOfficeIssues({ jobs: [{ id: "j", name: "J", sourceAdvance: { raw: JSON.stringify({ items: [{ status: "issue" }] }) } }] })],
    ];
    for (const [pack, issues] of cases) { expect(issues.length, pack).toBeGreaterThan(0); for (const issue of issues) expect(panels.get(pack), `${pack}:${issue.panel}`).toContain(issue.panel); }
    expect(PACKS.map(pack => pack.id).sort()).toEqual(cases.map(([pack]) => pack).sort());
  });
  it("one unreadable plan is named and never hides the others", () => {
    const store: Record<string, string> = { "sbd.avVideo.v1": "{broken", "sbd.avLighting.v1": JSON.stringify({ items: [{ id: "f", unit: "1", fixture: "Spot", status: "issue" }] }), "sbd.shop.v1": JSON.stringify({ items: [{ id: "i", title: "Truss", status: "working", blocker: "pins" }] }), "sbd.avAudio.v1": "null" };
    const index = collectIssues({ getItem: key => store[key] ?? null }, PACKS);
    expect(summary(index.issues)).toEqual(["blocking|fixtures|Unit 1 Spot", "watch|worklist|Truss"]);
    expect(index.issues.map(issue => issue.label)).toEqual(["Lighting", "The Shop"]);
    expect(index.notices).toEqual(["The saved Audio plan is unreadable, so its issues are not listed.", "The saved Video plan is unreadable, so its issues are not listed."]);
    expect(collectIssues({ getItem: () => { throw new Error("blocked"); } }, PACKS)).toEqual({ issues: [], notices: ["Browser storage is unavailable, so saved plans cannot be checked."] });
  });
  it("Rail counts follow each pack's console identity and ignore standalone rows", () => {
    const issues = [
      { pack: "lighting", label: "Lighting", recordId: "f1", title: "Spot", severity: "blocking" as const, status: "issue", panel: "fixtures" },
      { pack: "lighting", label: "Lighting", recordId: "f2", title: "Wash", severity: "watch" as const, status: "watch", panel: "fixtures" },
      { pack: "video", label: "Video", recordId: "r1", title: "CAM 1", severity: "blocking" as const, status: "issue", panel: "patch" },
      { pack: "suite", label: "Standalone", recordId: "s1", title: "Radio", severity: "blocking" as const, status: "issue", panel: "issues" },
    ];
    expect(railIssueCounts(issues, [{ id: "lighting", consoleId: "lighting" }, { id: "video", consoleId: "av-video" }])).toEqual({ "console:lighting": 2, "console:av-video": 1 });
  });
  it("standalone log: versioned read, add, resolve, remove, and unreadable bytes stay put", () => {
    expect(parseStandalone(null)).toEqual({ log: { version: 1, items: [] }, raw: null, writable: true });
    expect(parseStandalone("{broken").writable).toBe(false);
    expect(parseStandalone("{broken").notice).toMatch(/unreadable/);
    expect(parseStandalone(JSON.stringify({ version: 2, items: [] })).notice).toMatch(/unsupported version/);
    const added = addStandalone({ version: 1, items: [] }, { title: "  Radio down  ", severity: "blocking", detail: "Spare pack missing", owner: "Sam", jobId: "j1" });
    expect(added.items).toHaveLength(1);
    expect(added.items[0]).toMatchObject({ title: "Radio down", severity: "blocking", status: "issue", owner: "Sam", detail: "Spare pack missing", jobId: "j1" });
    expect(standaloneIssues(added)[0]).toMatchObject({ pack: "suite", label: "Standalone", title: "Radio down", panel: "issues" });
    const resolved = resolveStandalone(added, added.items[0].id);
    expect(standaloneIssues(resolved)).toEqual([]);
    expect(resolved.items[0].resolved).toBe(true);
    expect(removeStandalone(resolved, added.items[0].id).items).toEqual([]);
    const full = { version: 1 as const, items: Array.from({ length: 200 }, (_, index) => ({ id: `r${index}`, title: `Resolved ${index}`, severity: "watch" as const, status: "watch", resolved: true })) };
    expect(addStandalone(full, { title: "New open issue", severity: "blocking" }).items.filter(item => !item.resolved)).toHaveLength(1);
    const store: Record<string, string> = {};
    const raw = writeStandalone({ getItem: key => store[key] ?? null, setItem: (key, value) => { store[key] = value; } }, added, null);
    expect(store[STANDALONE_KEY]).toBe(raw);
    expect(readStandalone({ getItem: key => store[key] ?? null }).log.items[0].title).toBe("Radio down");
    expect(() => writeStandalone({ getItem: () => "other", setItem: () => {} }, added, raw)).toThrow(/another tab/);
    expect(mergeIssueLists(
      [{ pack: "lighting", label: "Lighting", recordId: "f", title: "Spot", severity: "watch", status: "watch", panel: "fixtures" }],
      standaloneIssues(added),
    ).map(issue => issue.severity)).toEqual(["blocking", "watch"]);
  });
});
