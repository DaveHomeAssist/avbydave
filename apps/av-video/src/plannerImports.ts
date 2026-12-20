// Reads the results of the two specialist planners into Displays & Projection records.
// Throwline: a "throwline-job" export, or the jobs it saved in this browser.
// LED Wall Calculator: the wall it holds in its saved state.
// Both are read only here; neither planner's data is changed.
import { Display, newDisplay } from "./displays";

export const THROWLINE_JOBS = "throwline:jobs:v2";
export const LED_WALL_STATE = "avCalculator.v1";
type Bag = Record<string, unknown>;
const bag = (value: unknown): Bag | null => value && typeof value === "object" && !Array.isArray(value) ? value as Bag : null;
const str = (value: unknown) => typeof value === "string" ? value.trim() : "";
const num = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)) ? Number(value) : NaN;
const trim = (value: number, places = 2) => String(Number(value.toFixed(places)));

export function isThrowlineJob(value: Bag): boolean { return value.type === "throwline-job" && Boolean(bag(value.state)); }
export function isLedWallState(value: Bag): boolean { return value.schema === undefined && "ledPitchMm" in value && "ledCabinetsWide" in value; }
// The source copy kept with the plan, and what a repeat import is matched on: only what the
// record is built from, so a new export time or an unrelated calculator field is not a new source.
export function plannerSource(value: Bag): string {
  if (isThrowlineJob(value)) return JSON.stringify({ type: "throwline-job", version: 2, state: value.state, ...(bag(value.summary) ? { summary: value.summary } : {}) });
  return JSON.stringify(Object.fromEntries(Object.keys(value).filter(key => key.startsWith("led")).sort().map(key => [key, value[key]])));
}
// Jobs Throwline saved in this browser, each as its own importable source.
export function savedThrowlineJobs(raw: string | null): { name: string; raw: string }[] {
  if (!raw) return [];
  let parsed: unknown; try { parsed = JSON.parse(raw); } catch { return []; }
  const items = Array.isArray(parsed) ? parsed : bag(parsed)?.jobs;
  return (Array.isArray(items) ? items : []).map(bag).filter((job): job is Bag => Boolean(job && bag(job.state)))
    .map((job, index) => ({ name: str(job.name) || str(bag(job.state)?.job) || `Throwline job ${index + 1}`,
      raw: plannerSource({ type: "throwline-job", state: job.state, ...(bag(job.summary) ? { summary: job.summary } : {}) }) }));
}

// Throwline stores lengths in inches and remembers the unit the operator worked in.
function length(inches: number, unit: unknown): string {
  if (!Number.isFinite(inches) || inches <= 0) return "";
  if (unit === "m") return `${trim(inches / 39.37007874015748)} m`;
  if (unit === "ft") return `${trim(inches / 12)} ft`;
  const whole = Math.round(inches * 10) / 10, feet = Math.floor(whole / 12), rest = trim(whole - feet * 12, 1);
  return rest === "0" ? `${feet}'` : `${feet}' ${rest}"`;
}
function throwlineRecord(job: Bag, fallbackName: string): Omit<Display, "id" | "origin"> {
  const state = bag(job.state);
  if (!state) throw new Error("That Throwline job has no saved state. Nothing was imported.");
  const summary = bag(job.summary) ?? {};
  const w = num(state.w), h = num(state.h), a = num(state.trA), b = num(state.trB);
  const ratio = Number.isFinite(a) && Number.isFinite(b) ? (a === b ? `${trim(a, 3)}:1` : `${trim(a, 3)} to ${trim(b, 3)}:1`) : "";
  const size = str(summary.size) || (length(w, state.unit) && length(h, state.unit) ? `${length(w, state.unit)} × ${length(h, state.unit)}` : "");
  return { ...newDisplay("projection"),
    screen: str(summary.screen) || str(state.job) || fallbackName,
    size, aspect: str(summary.aspect) || (w > 0 && h > 0 ? `${trim(w / h)}:1` : ""),
    projector: str(summary.projector) || str(state.projectorModel) || str(state.catalogProjectorId) || str(state.familyId),
    lens: str(summary.lens) || [str(state.catalogLensId) || str(state.lensId), ratio].filter(Boolean).join(" · "),
    throwDistance: str(summary.throwDistance) || length(num(state.dist), state.unit),
    notes: "Planned in Throwline. Confirm on site before marking ready." };
}
export function throwlineDisplay(value: Bag, fingerprint: string): Display {
  return { ...throwlineRecord(value, "Throwline job"), id: `${fingerprint}:0`, origin: fingerprint };
}

export type LedWall = { product: string; cabinetsWide: number; cabinetsHigh: number; widthPx: number; heightPx: number; widthMm: number; heightMm: number; pitchMm: number; refreshHz: number };
// Same whole-cabinet rules as calculateLedWall() in js/av-calculator.js: rotation swaps the
// cabinet, and a target size or raster rounds up to whole cabinets.
export function ledWall(state: Bag): LedWall {
  const need = (key: string) => { const value = num(state[key]); if (!(value > 0)) throw new Error("The LED Wall Calculator has no complete wall saved. Open it, set the cabinet and layout, then import again."); return value; };
  const pitchMm = need("ledPitchMm"), enteredW = need("ledCabinetWidthMm"), enteredH = need("ledCabinetHeightMm");
  const givenW = num(state.ledCabinetPixelsWide), givenH = num(state.ledCabinetPixelsHigh), given = givenW > 0 && givenH > 0;
  const pxW = given ? givenW : Math.max(1, Math.round(enteredW / pitchMm)), pxH = given ? givenH : Math.max(1, Math.round(enteredH / pitchMm));
  const rotated = String(state.ledCabinetRotation) === "90";
  const cabW = rotated ? enteredH : enteredW, cabH = rotated ? enteredW : enteredH, cabPxW = rotated ? pxH : pxW, cabPxH = rotated ? pxW : pxH;
  const up = (value: number) => Math.max(1, Math.ceil(value - 1e-10));
  const mode = state.ledMode;
  const cabinetsWide = mode === "targetSize" ? up(need("ledTargetWidthFt") * 304.8 / cabW) : mode === "targetRaster" ? up(need("ledTargetWidthPx") / cabPxW) : need("ledCabinetsWide");
  const cabinetsHigh = mode === "targetSize" ? up(need("ledTargetHeightFt") * 304.8 / cabH) : mode === "targetRaster" ? up(need("ledTargetHeightPx") / cabPxH) : need("ledCabinetsHigh");
  return { product: str(state.ledProductName) || "LED wall", cabinetsWide, cabinetsHigh, widthPx: cabPxW * cabinetsWide, heightPx: cabPxH * cabinetsHigh,
    widthMm: cabW * cabinetsWide, heightMm: cabH * cabinetsHigh, pitchMm, refreshHz: num(state.ledRefreshHz) };
}
function aspect(width: number, height: number): string {
  const gcd = (a: number, b: number): number => b ? gcd(b, a % b) : a;
  if (Number.isInteger(width) && Number.isInteger(height)) { const d = gcd(width, height); if (width / d <= 64 && height / d <= 64) return `${width / d}:${height / d}`; }
  return `${trim(width / height)}:1`;
}
export function ledWallDisplay(state: Bag, fingerprint: string): Display {
  const wall = ledWall(state);
  return { ...newDisplay("display"), id: `${fingerprint}:0`, origin: fingerprint, display: `${wall.product} wall`, type: "LED wall",
    resolution: `${wall.widthPx} × ${wall.heightPx}`, aspect: aspect(wall.widthPx, wall.heightPx), refresh: wall.refreshHz > 0 ? `${trim(wall.refreshHz)} Hz` : "",
    notes: `${wall.cabinetsWide} × ${wall.cabinetsHigh} cabinets · ${trim(wall.widthMm / 1000)} m × ${trim(wall.heightMm / 1000)} m · ${trim(wall.pitchMm)} mm pitch. Planned in LED Wall Calculator. Confirm the processor and port map before marking ready.` };
}
