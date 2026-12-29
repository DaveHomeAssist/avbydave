import { describe, expect, it } from "vitest";
import fixture from "./fixtures/whole-show.json";
import { compact, isWide, type PrintSheet } from "../../shared/av-console/printSheet";
import { parseDoc } from "../../av-audio/src/model";
import { printDoc as audio } from "../../av-audio/src/print";
import { emptyDocument, newRoute, parseDocument } from "../../av-video/src/model";
import { newDisplay } from "../../av-video/src/displays";
import { newShot } from "../../av-video/src/sequences";
import { printDoc as video } from "../../av-video/src/print";
import { parsePlan as lightingPlan } from "../../av-lighting/src/model";
import { printDoc as lighting } from "../../av-lighting/src/print";
import { parsePlan as powerPlan } from "../../infrastructure/src/model";
import { printDoc as power } from "../../infrastructure/src/print";
import { parsePlan as shopPlan } from "../../the-shop/src/model";
import { printDoc as shop } from "../../the-shop/src/print";
import { parseRun } from "../../show-control/src/model";
import { printDoc as control } from "../../show-control/src/print";
import { parsePlan as officePlan } from "../../front-office/src/model";
import { printDoc as office } from "../../front-office/src/print";

const saved = fixture as unknown as Record<string, unknown>;
const section = (sheet: PrintSheet, heading: string) => compact(sheet.sections).find(item => item.heading === heading);
const words = (sheet: PrintSheet) => JSON.stringify([sheet.title, sheet.facts, compact(sheet.sections)]);

describe("printable sheets", () => {
  it("drops empty sections and unused columns but keeps the first", () => {
    const [only] = compact([{ heading: "A", columns: ["Name", "Used", "Blank"], rows: [["", 0, null], ["x", "y", " "]] }, { heading: "B", columns: ["Name"], rows: [] }]);
    expect(only.columns).toEqual(["Name", "Used"]);
    expect(only.rows).toEqual([["", "0"], ["x", "y"]]);
    expect(isWide([{ columns: Array(8).fill("c") }])).toBe(true);
  });
  it("prints every saved record of the example show", () => {
    const lights = lightingPlan(saved["sbd.avLighting.v1"]);
    expect(section(lighting(lights), "Fixtures")!.rows).toHaveLength(lights.items.length);
    const infra = powerPlan(saved["sbd.infrastructure.v1"]);
    expect(section(power(infra), "Power")!.rows.length + section(power(infra), "Network")!.rows.length + section(power(infra), "Cable")!.rows.length).toBe(infra.records.length);
    const gear = shopPlan(saved["sbd.shop.v1"]);
    expect(compact(shop(gear).sections).reduce((total, item) => total + item.rows.length, 0)).toBe(gear.items.length);
    const run = parseRun(saved["sbd.showControl.v1"]);
    expect(section(control(run), "Cues")!.rows.map(row => row[0])).toEqual(run.cues.map(cue => cue.number));
    expect(section(control(run), "Cues")!.columns).toContain("Called");
    const jobs = officePlan(saved["sbd.frontOffice.document.v1"]);
    expect(section(office(jobs), "Jobs")!.rows[0]).toEqual(expect.arrayContaining([jobs.jobs[0].name, "Northwind Events", "Grand Ballroom"]));
    const inputs = parseDoc(saved["sbd.avAudio.v1"]);
    expect(section(audio(inputs), "Inputs")!.rows).toHaveLength(inputs.channels.length);
    const routes = parseDocument(JSON.stringify(saved["sbd.avVideo.v1"]));
    expect(section(video(routes), "Routes")!.rows).toHaveLength(routes.routes.length);
  });
  it("names linked routes and cues, and leaves switched off video modules out", () => {
    const route = { ...newRoute(), id: "r", source: "Cam 1", destination: "Wall", backup: "Cam 2" };
    const doc = { ...emptyDocument(), routes: [route], displays: [{ ...newDisplay("display"), display: "LED", routeId: "r" }], shots: [{ ...newShot(), camera: "1", cueId: "q" }] };
    const sheet = video(doc, [{ id: "q", number: "4", label: "Walk on" }]);
    expect(words(sheet)).toContain("Cam 1 to Wall");
    expect(words(sheet)).toContain("4 · Walk on");
    const off = video({ ...doc, modules: { ...doc.modules, displays: false, cameras: false, backups: false } });
    expect(compact(off.sections).map(item => item.heading)).toEqual(["Routes"]);
    expect(words(off)).not.toContain("Cam 2");
  });
});
