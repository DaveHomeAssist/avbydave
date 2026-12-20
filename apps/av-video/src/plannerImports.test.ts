import { describe, expect, it } from "vitest";
import { applyImport, emptyDocument, previewImport } from "./model";
import { ledWall, savedThrowlineJobs } from "./plannerImports";

const state = { version: 4, unit: "ftin", job: "Main screen", w: 192, h: 108, familyId: "pana-1chip", lensId: "et-dle150", trA: 1.3, trB: 1.89, projectorModel: "PT-RZ990", dist: 300 };
const summary = { screen: "Main screen", size: "16' × 9'", aspect: "1.78:1", projector: "PT-RZ990", lens: "ET-DLE150 · 1.3 to 1.89:1", throwDistance: "25'" };
const job = (extra = {}) => JSON.stringify({ type: "throwline-job", version: 2, exportedAt: "2026-12-20T00:00:00.000Z", state, summary, ...extra });
const led = { splRef: 100, ledMode: "layout", ledProductName: "Custom P2.9 500 mm", ledPitchMm: 2.9, ledCabinetWidthMm: 500, ledCabinetHeightMm: 500, ledCabinetPixelsWide: 172, ledCabinetPixelsHigh: 172, ledCabinetRotation: "0", ledCabinetsWide: 8, ledCabinetsHigh: 5, ledTargetWidthFt: 16, ledTargetHeightFt: 9, ledTargetWidthPx: 1920, ledTargetHeightPx: 1080, ledRefreshHz: 60 };

describe("planner imports", () => {
  it("turns a Throwline job into one projection record with the five planned fields", async () => {
    const preview = await previewImport(job(), "main-screen.json");
    expect(preview.displays).toHaveLength(1);
    const [row] = preview.displays;
    expect(row).toMatchObject({ kind: "projection", screen: "Main screen", size: "16' × 9'", aspect: "1.78:1", projector: "PT-RZ990", lens: "ET-DLE150 · 1.3 to 1.89:1", throwDistance: "25'", origin: preview.fingerprint });
    expect(preview.name).toBe("Throwline · Main screen");
  });
  it("fills the fields from the saved state when a job has no summary", async () => {
    const [row] = (await previewImport(JSON.stringify({ type: "throwline-job", version: 2, state }), "old.json")).displays;
    expect(row).toMatchObject({ size: "16' × 9'", aspect: "1.78:1", projector: "PT-RZ990", lens: "et-dle150 · 1.3 to 1.89:1", throwDistance: "25'" });
    const [metric] = (await previewImport(JSON.stringify({ type: "throwline-job", version: 2, state: { ...state, unit: "m" } }), "m.json")).displays;
    expect(metric.throwDistance).toBe("7.62 m");
  });
  it("refuses the same job twice, whatever its export time, and leaves the plan unchanged", async () => {
    const doc = applyImport(emptyDocument(), await previewImport(job(), "a.json"));
    expect(doc.displays).toHaveLength(1);
    expect(doc.imports[0].raw).not.toContain("exportedAt");
    const again = await previewImport(job({ exportedAt: "2027-01-01T00:00:00.000Z" }), "b.json");
    expect(() => applyImport(doc, again)).toThrow(/already imported/);
    const moved = await previewImport(JSON.stringify({ type: "throwline-job", version: 2, state: { ...state, dist: 360 }, summary: { ...summary, throwDistance: "30'" } }), "c.json");
    expect(applyImport(doc, moved).displays).toHaveLength(2);
  });
  it("lists each saved Throwline job as its own source", async () => {
    const saved = JSON.stringify({ version: 2, jobs: [{ id: "job-1", name: "Main", savedAt: "x", state, summary }, { id: "job-2", name: "Delay", savedAt: "y", state: { ...state, job: "Delay", w: 120, h: 67.5 } }, { id: "bad" }] });
    const jobs = savedThrowlineJobs(saved);
    expect(jobs.map(entry => entry.name)).toEqual(["Main", "Delay"]);
    expect((await previewImport(jobs[0].raw, jobs[0].name)).fingerprint).toBe((await previewImport(job(), "file.json")).fingerprint);
    expect((await previewImport(jobs[1].raw, jobs[1].name)).displays[0]).toMatchObject({ screen: "Delay", size: "10' × 5' 7.5\"" });
    expect(savedThrowlineJobs("not json")).toEqual([]);
    expect(savedThrowlineJobs(null)).toEqual([]);
  });
  it("turns the saved LED wall into one display record with raster, aspect and refresh", async () => {
    const preview = await previewImport(JSON.stringify(led), "LED Wall Calculator");
    expect(preview.displays[0]).toMatchObject({ kind: "display", display: "Custom P2.9 500 mm wall", type: "LED wall", resolution: "1376 × 860", aspect: "8:5", refresh: "60 Hz" });
    expect(preview.displays[0].notes).toContain("8 × 5 cabinets · 4 m × 2.5 m");
    const doc = applyImport(emptyDocument(), preview);
    const unrelated = await previewImport(JSON.stringify({ ...led, splRef: 94 }), "LED Wall Calculator");
    expect(() => applyImport(doc, unrelated)).toThrow(/already imported/);
  });
  it("follows the calculator's whole-cabinet rules", () => {
    expect(ledWall({ ...led, ledMode: "targetRaster" })).toMatchObject({ cabinetsWide: 12, cabinetsHigh: 7, widthPx: 2064, heightPx: 1204 });
    expect(ledWall({ ...led, ledMode: "targetSize" })).toMatchObject({ cabinetsWide: 10, cabinetsHigh: 6 });
    expect(ledWall({ ...led, ledCabinetHeightMm: 1000, ledCabinetPixelsHigh: 344, ledCabinetRotation: "90" })).toMatchObject({ widthPx: 344 * 8, heightPx: 172 * 5, widthMm: 8000 });
    expect(ledWall({ ...led, ledCabinetPixelsWide: null, ledCabinetPixelsHigh: null })).toMatchObject({ widthPx: 172 * 8 });
    expect(() => ledWall({ ...led, ledCabinetsWide: 0 })).toThrow(/no complete wall/);
  });
});
