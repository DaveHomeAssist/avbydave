import { describe, expect, it } from "vitest";
import { emptyDocument, parseShowAdvance, alreadyImportedAdvance, appendShowAdvance } from "../../../front-office/model.mjs";
import { advanceFile, advanceQuestions, topics } from "./advanceFile";

const all = topics.map(([topic]) => topic);
describe("advance questions as a Show Advance file", () => {
  it("is a file Front Office imports, with every question present and marked needed", () => {
    const raw = advanceFile({ gig: "keynote", show: "Spring Gala", label: "Corporate keynote", date: "2027-03-01", selected: all });
    const source = parseShowAdvance(raw);
    const asked = advanceQuestions("keynote", all).flatMap(row => row.lines);
    expect(asked).toHaveLength(6);
    expect(source.items.map(row => row.ask)).toEqual(asked);
    expect(source.statusCounts).toEqual({ needed: 6 });
    expect(source.unsupportedStatuses).toEqual([]);
    expect(source.meta).toEqual({ showName: "Spring Gala", client: "", venue: "", showDate: "2027-03-01" });
    expect(source.items.map(row => row.section)).toEqual(["power", "network", "network", "venue", "venue", "labor"]);
    const doc = appendShowAdvance(emptyDocument(), source, { clientId: "", venueId: "", clientName: "Acme", venueName: "Grand Hall", jobName: "Spring Gala" });
    expect(doc.jobs).toHaveLength(1);
    expect(doc.jobs[0].stage).toBe("Advance");
    expect(alreadyImportedAdvance(doc, parseShowAdvance(raw))).toBe(true);
    expect(() => appendShowAdvance(doc, parseShowAdvance(raw), { clientId: doc.clients[0].id, venueId: doc.venues[0].id, clientName: "", venueName: "", jobName: "Again" })).toThrow(/already copied/);
  });
  it("carries only the chosen topics and falls back to the template name", () => {
    const source = parseShowAdvance(advanceFile({ gig: "club", show: "", label: "Club night", date: "", selected: ["Access"] }));
    expect(source.meta.showName).toBe("Club night");
    expect(source.items).toHaveLength(2);
    expect(new Set(source.items.map(row => row.id)).size).toBe(2);
  });
});
