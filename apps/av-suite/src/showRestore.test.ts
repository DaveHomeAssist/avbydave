import { describe, expect, it } from "vitest";
import fixture from "./fixtures/whole-show.json";
import { createNamedShow, duplicateNamedShow, readNamedShows, restoreActiveShow, switchNamedShow, syncActiveShowFromLive } from "./namedShows";
import { exportShowBundle, parseShowBundle, serializeShowBundle } from "./showBundle";

/* An invented show with every department filled. The expected state is read from
   this file, not from the export under test. */
const SHOW: Record<string, unknown> = fixture;
const saved = (docs: Record<string, unknown>) => Object.fromEntries(Object.entries(docs).map(([key, doc]) => [key, JSON.stringify(doc)]));
const REGISTRY = "sbd.avSuite.shows.v1";
const PREFERENCES = { "av-theme-mode.v1": "light", "sbd.avSuite.job.v1": "j-9" };

/* limit counts characters across keys and values, the way browser storage does. */
function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const size = (map: Map<string, string>) => [...map].reduce((sum, [key, value]) => sum + key.length + value.length, 0);
  const store = {
    limit: Infinity,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (size(new Map(data).set(key, value)) > store.limit) throw new Error("QuotaExceededError");
      data.set(key, value);
    },
    removeItem: (key: string) => { data.delete(key); },
    dump: () => Object.fromEntries(data),
    size: () => size(data),
  };
  return store;
}

const exported = () => serializeShowBundle(exportShowBundle(memory({ ...saved(SHOW), ...PREFERENCES }), "2026-12-28T05:00:00.000Z"));

/* A browser that already holds two shows, unsaved drafts and preferences. */
function busyBrowser(note = "") {
  const store = memory({ ...PREFERENCES });
  store.setItem("sbd.avLighting.v1", JSON.stringify({ schema: "system-by-dave.av-lighting.v1", meta: { showName: "Other show", venue: "", lead: "" }, items: [] }));
  syncActiveShowFromLive(store);
  createNamedShow(store, "Current show");
  store.setItem("sbd.showOps.document.v1", JSON.stringify({ schema: "system-by-dave.show-ops.v1", show: "Old hall", date: "", notes: note, rooms: [], crew: [], tasks: [], roomCheckSources: [], taskBoardSources: [], crewCallSources: [] }));
  syncActiveShowFromLive(store);
  store.setItem("sbd.avVideo.draft.v1", '{"unsaved":true}');
  return store;
}

describe("whole-show restore", () => {
  it("has a fixture for every department, the issue log and the calculator", () => {
    expect(Object.keys(SHOW).sort()).toEqual([
      "avCalculator.v1", "sbd.avAudio.v1", "sbd.avLighting.v1", "sbd.avSuite.issues.v1", "sbd.avVideo.v1",
      "sbd.frontOffice.document.v1", "sbd.infrastructure.v1", "sbd.shop.v1", "sbd.showControl.v1", "sbd.showOps.document.v1",
    ]);
  });

  it("restores every department exactly, in a clean browser and over another show", () => {
    const raw = exported();
    for (const target of [memory({ ...PREFERENCES }), busyBrowser()]) {
      const others = readNamedShows(target)?.shows.slice(0, -1) ?? [];
      restoreActiveShow(target, parseShowBundle(raw));
      const { [REGISTRY]: _registry, ...live } = target.dump();
      expect(live).toEqual({ ...saved(SHOW), ...PREFERENCES });
      const registry = readNamedShows(target)!;
      expect(registry.shows.find(show => show.id === registry.activeId)!.records).toEqual(saved(SHOW));
      expect(registry.shows.slice(0, -1)).toEqual(others);
    }
  });

  it("refuses a file cut off at any point", () => {
    const raw = exported().trimEnd();
    const step = Math.max(1, Math.floor(raw.length / 400));
    for (let end = 0; end < raw.length; end += step) expect(() => parseShowBundle(raw.slice(0, end))).toThrow(/Nothing was changed/);
    expect(() => parseShowBundle(raw.slice(0, -1))).toThrow(/not valid JSON/);
  });

  it("refuses other versions and a damaged department even when the rest is good", () => {
    const bundle = JSON.parse(exported());
    for (const schemaVersion of [0, 2, "1", null, undefined]) {
      expect(() => parseShowBundle(JSON.stringify({ ...bundle, schemaVersion }))).toThrow(/unsupported version/);
    }
    for (const id of Object.keys(bundle.show.departments)) {
      for (const damage of [null, [], "text"]) {
        const show = { ...bundle.show, departments: { ...bundle.show.departments, [id]: damage } };
        expect(() => parseShowBundle(JSON.stringify({ ...bundle, show })), `${id} ${JSON.stringify(damage)}`).toThrow(/Nothing was changed/);
      }
    }
    expect(() => parseShowBundle(JSON.stringify({ ...bundle, show: { ...bundle.show, issues: { version: 9, items: [] } } }))).toThrow(/Nothing was changed/);
  });

  it("leaves everything as it was when storage fills up part way", () => {
    const bundle = parseShowBundle(exported());
    const done = memory(busyBrowser("x".repeat(3000)).dump());
    restoreActiveShow(done, bundle);
    const start = busyBrowser("x".repeat(3000));
    const before = start.dump();
    const from = start.size(), to = done.size();
    expect(to).toBeGreaterThan(from);
    for (let i = 0; i < 60; i++) {
      const target = memory(before);
      target.limit = from + Math.floor((to - from) * i / 60);
      expect(() => restoreActiveShow(target, bundle), `limit ${target.limit}`).toThrow(/QuotaExceeded/);
      expect(target.dump(), `limit ${target.limit}`).toEqual(before);
    }
  });
});

describe("changing the open show when storage fails", () => {
  const actions: [string, (store: ReturnType<typeof busyBrowser>) => unknown][] = [
    ["switch", store => switchNamedShow(store, readNamedShows(store)!.shows[0].id)],
    ["new", store => createNamedShow(store, "Third show")],
    ["duplicate", store => duplicateNamedShow(store)],
  ];
  /* Fail each write in turn, so every point in the change is covered. */
  for (const [name, act] of actions) it(`${name} changes everything or nothing at every write`, () => {
    let failures = 0;
    for (let failAt = 1; failAt < 60; failAt++) {
      const store = busyBrowser("n".repeat(400));
      const before = store.dump();
      const write = store.setItem;
      let writes = 0, broken = false;
      store.setItem = (key, value) => {
        if (++writes === failAt) { broken = true; throw new Error("QuotaExceededError"); }
        write(key, value);
      };
      try { act(store); } catch { /* checked below */ }
      if (!broken) break;
      failures++;
      expect(store.dump()).toEqual(before);
      store.setItem = write;
      syncActiveShowFromLive(store);
      expect(readNamedShows(store)!.shows.map(show => show.records)).toEqual(readNamedShows(memory(before))!.shows.map(show => show.records));
    }
    expect(failures).toBeGreaterThan(0);
  });
});
