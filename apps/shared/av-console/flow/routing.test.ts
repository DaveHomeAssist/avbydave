import { describe, expect, it } from "vitest";
import { crosses, orthogonalPath, routeCables, type Obstacle } from "./routing";

// Pack-neutral checks. Video's own routing.test.ts covers its sample graph and SVG handoff.
const box = (x: number, y: number): Obstacle => ({ x, y, width: 260, height: 126 });
const clear = (points: { x: number; y: number }[], boxes: Obstacle[]) => points.slice(1).every((p, i) => !boxes.some(b => crosses(points[i], p, b)));
describe("shared flow router", () => {
  it("draws only horizontal and vertical segments from start to end", () => {
    const route = orthogonalPath({ x: 284, y: 100 }, { x: 698, y: 380 }, [box(24, 40), box(704, 320)]);
    expect(route.blocked).toBe(false);
    expect(route.points[0]).toEqual({ x: 284, y: 100 });
    expect(route.points.at(-1)).toEqual({ x: 698, y: 380 });
    expect(route.points.slice(1).every((p, i) => p.x === route.points[i].x || p.y === route.points[i].y)).toBe(true);
    expect(route.path).toMatch(/^M\s*284[ ,]100\b/);
  });
  it("bends a wire around a device box that sits between its ends", () => {
    const boxes = [box(24, 138), box(364, 138), box(704, 138)];
    const route = orthogonalPath({ x: 284, y: 183 }, { x: 698, y: 183 }, boxes);
    expect(route.blocked).toBe(false);
    expect(clear(route.points, boxes)).toBe(true);
    expect(route.points.length).toBeGreaterThan(2);
  });
  it("routes every cable of a column layout, keyed by cable id", () => {
    const boxes = [box(24, 138), box(364, 138), box(704, 40), box(704, 316), box(1044, 316)];
    const cables = [
      { id: "a", target: "dsp", start: { x: 284, y: 183 }, end: { x: 358, y: 183 } },
      { id: "b", target: "tops", start: { x: 624, y: 183 }, end: { x: 698, y: 85 } },
      { id: "c", target: "amp", start: { x: 624, y: 201 }, end: { x: 698, y: 361 } },
      { id: "d", target: "subs", start: { x: 964, y: 361 }, end: { x: 1038, y: 361 } },
    ];
    const routed = routeCables(cables, boxes);
    expect([...routed.keys()].sort()).toEqual(["a", "b", "c", "d"]);
    for (const cable of cables) { const route = routed.get(cable.id)!; expect(route.blocked).toBe(false); expect(clear(route.points, boxes)).toBe(true); expect(route.points.at(-1)).toEqual(cable.end); }
  });
});
