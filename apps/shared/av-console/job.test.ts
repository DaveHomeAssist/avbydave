import { describe, expect, it } from "vitest";
import { findJob, JOB_STORE, keepJob, listJobs, plansLinkedTo, unlinked, unnamed, withJob } from "./job";

const store = (raw: string | null) => ({ getItem: (key: string) => key === JOB_STORE ? raw : null });
const frontOffice = {
  version: 1,
  clients: [{ id: "c1", name: "Acme", contact: "", notes: "" }],
  venues: [{ id: "v1", name: "Grand Hall", location: "Philadelphia", notes: "" }],
  jobs: [{ id: "j1", name: "Spring Gala", clientId: "c1", venueId: "v1", stage: "Advance", nextAction: "", updates: [] }],
};

describe("job links", () => {
  it("lists saved Front Office jobs with their client and venue", () => {
    const list = listJobs(store(JSON.stringify(frontOffice)));
    expect(list).toEqual({ error: "", jobs: [{ id: "j1", name: "Spring Gala", client: "Acme", venue: "Grand Hall", location: "Philadelphia", stage: "Advance" }] });
    expect(findJob(list, "j1")?.name).toBe("Spring Gala");
    expect(findJob(list, "gone")).toBeUndefined();
  });
  it("reports no jobs, without throwing, when nothing is saved or the document is unreadable", () => {
    expect(listJobs(store(null))).toEqual({ jobs: [], error: "" });
    for (const raw of ["{broken", "[]", JSON.stringify({ version: 2, jobs: [] }), JSON.stringify({ version: 1 })]) {
      const list = listJobs(store(raw));
      expect(list.jobs).toEqual([]); expect(list.error).toMatch(/unreadable/);
    }
    expect(listJobs({ getItem: () => { throw new Error("blocked"); } }).error).toMatch(/unavailable/);
  });
  it("skips damaged rows and duplicate ids instead of failing the list", () => {
    const list = listJobs(store(JSON.stringify({ ...frontOffice, jobs: [null, { id: "", name: "x" }, { id: "j1", name: "  " }, frontOffice.jobs[0], { ...frontOffice.jobs[0], name: "Copy" }, { id: "j2", name: "Loose", clientId: "none", venueId: "none" }] })));
    expect(list.jobs.map(job => [job.id, job.name, job.client, job.venue])).toEqual([["j1", "Spring Gala", "Acme", "Grand Hall"], ["j2", "Loose", "", ""]]);
  });
  it("names the saved plans linked to a job and skips unreadable or unlinked ones", () => {
    const saved: Record<string, string> = { "sbd.avVideo.v1": JSON.stringify({ jobId: "j1" }), "sbd.showOps.document.v1": JSON.stringify({ jobId: "j1" }), "sbd.avAudio.v1": JSON.stringify({ jobId: "j2" }), "sbd.shop.v1": "{broken", "sbd.avLighting.v1": "null" };
    expect(plansLinkedTo({ getItem: key => saved[key] ?? null }, "j1")).toEqual(["Show Ops", "Video"]);
    expect(plansLinkedTo({ getItem: () => { throw new Error("blocked"); } }, "j1")).toEqual([]);
  });
  it("leaves a document without a link exactly as it was", () => {
    const doc = { schema: "x", items: [] };
    expect(withJob(doc, { schema: "x", items: [] })).toBe(doc);
    expect(withJob(doc, null)).toBe(doc);
  });
  it("carries a valid link and rejects a damaged one", () => {
    expect(withJob({ schema: "x" }, { jobId: "j1" })).toEqual({ schema: "x", jobId: "j1" });
    for (const jobId of ["", " j1", 7, null, "x".repeat(101)]) expect(() => withJob({ schema: "x" }, { jobId })).toThrow(/job link/);
    // A validator that passes the source through must not smuggle an unchecked value.
    expect(withJob({ schema: "x", jobId: "stale" } as { schema: string }, { schema: "x" })).toEqual({ schema: "x" });
  });
  it("keeps the link across a rebuilt document and removes it on unlink", () => {
    expect(keepJob({ jobId: "j1" }, { schema: "x" })).toEqual({ schema: "x", jobId: "j1" });
    const next = { schema: "x" }; expect(keepJob({}, next)).toBe(next);
    expect(unlinked({ schema: "x", jobId: "j1" })).toEqual({ schema: "x" });
  });
  it("treats only blank and Untitled names as fillable", () => {
    expect([unnamed(""), unnamed("  "), unnamed("Untitled audio plan"), unnamed(undefined), unnamed("Spring Gala"), unnamed("Untitledish")]).toEqual([true, true, true, true, false, false]);
  });
});
