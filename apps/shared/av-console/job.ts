/* One identity for a show (reconciliation C1). Front Office jobs are the
   source of truth for which show a plan belongs to; every other application
   stores only an optional `jobId`. This module is the read-only view of the
   saved Front Office document. Nothing here writes to it. */
export const JOB_STORE = "sbd.frontOffice.document.v1";

export type JobRef = { id: string; name: string; client: string; venue: string; location: string; stage: string };
export type JobList = { jobs: JobRef[]; error: string };
/* A pack document's link to a job, and the only way the shell changes it. */
export type JobLink = { id: string | null; link: (job: JobRef | null, rename?: boolean) => void };

const str = (value: unknown, max = 500) => typeof value === "string" ? value.slice(0, max) : "";
type Row = Record<string, unknown>;
const rows = (value: unknown): Row[] => Array.isArray(value) ? value.filter((row): row is Row => Boolean(row) && typeof row === "object" && !Array.isArray(row)) : [];

/* Jobs from the saved Front Office document. An unreadable document yields no
   jobs and a plain message; it never throws into the caller. */
export function listJobs(storage: Pick<Storage, "getItem">): JobList {
  let raw: string | null;
  try { raw = storage.getItem(JOB_STORE); } catch { return { jobs: [], error: "Browser storage is unavailable, so saved jobs cannot be read." }; }
  if (raw === null) return { jobs: [], error: "" };
  let doc: Row | null = null;
  try { const parsed: unknown = JSON.parse(raw); if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) doc = parsed as Row; } catch { /* reported below */ }
  if (!doc || doc.version !== 1 || !Array.isArray(doc.jobs)) return { jobs: [], error: "The saved Front Office document is unreadable, so jobs cannot be listed. Open Front Office to recover it." };
  const clients = new Map(rows(doc.clients).map(row => [row.id, str(row.name)]));
  const venues = new Map(rows(doc.venues).map(row => [row.id, row]));
  const jobs: JobRef[] = [];
  for (const row of rows(doc.jobs)) {
    const id = cleanJobId(row.id), name = str(row.name).trim();
    if (!id || !name || jobs.some(job => job.id === id)) continue;
    const venue = venues.get(row.venueId);
    jobs.push({ id, name, client: clients.get(row.clientId) || "", venue: str(venue?.name), location: str(venue?.location), stage: str(row.stage, 40) });
  }
  return { jobs, error: "" };
}

export const findJob = (list: JobList, id: string | null | undefined) => id ? list.jobs.find(job => job.id === id) : undefined;
export const jobLabel = (job: JobRef) => [job.name, job.venue].filter(Boolean).join(" · ");

/* Saved plans in this browser that point at a job, for a warning before the job goes. */
const PLAN_STORES: [string, string][] = [["sbd.showOps.document.v1", "Show Ops"], ["sbd.avAudio.v1", "Audio"], ["sbd.avVideo.v1", "Video"], ["sbd.avLighting.v1", "Lighting"], ["sbd.infrastructure.v1", "Power, Network & Cable"], ["sbd.shop.v1", "The Shop"], ["sbd.showControl.v1", "Show Control"]];
export function plansLinkedTo(storage: Pick<Storage, "getItem">, jobId: string): string[] {
  return PLAN_STORES.filter(([key]) => {
    try { return (JSON.parse(storage.getItem(key) || "null") as { jobId?: unknown } | null)?.jobId === jobId; } catch { return false; }
  }).map(([, label]) => label);
}

export function cleanJobId(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 && value.length <= 100 && value === value.trim() ? value : undefined;
}

/* Compose the optional link at the console boundary, beside `workspace`, so
   each application's own validator stays unchanged. A document without a link
   comes back exactly as it was. */
export function withJob<T extends object>(doc: T, source: unknown): T & { jobId?: string } {
  const value = source && typeof source === "object" ? (source as { jobId?: unknown }).jobId : undefined;
  const { jobId: _dropped, ...rest } = doc as T & { jobId?: unknown };
  if (value === undefined) return ("jobId" in doc ? rest : doc) as T & { jobId?: string };
  const jobId = cleanJobId(value);
  if (!jobId) throw new Error("This file has an invalid job link. Nothing was changed.");
  return { ...rest, jobId } as T & { jobId?: string };
}
/* Carry the link across an edit that rebuilt the document. */
export function keepJob<T extends object>(current: { jobId?: string }, next: T): T & { jobId?: string } {
  return current.jobId ? { ...next, jobId: current.jobId } : next;
}
export function unlinked<T extends { jobId?: string }>(doc: T): T {
  const { jobId: _dropped, ...rest } = doc;
  return rest as T;
}
/* True when a linked plan goes by another name, so the shell can offer the job's. Plans cap
   their name length, so a cut copy of a long job name still counts as the same name. */
export const nameDiffers = (planName: string, job: JobRef) => {
  const name = planName.trim();
  return name !== job.name && !(name.length >= 119 && job.name.startsWith(name));
};
/* A name the operator has not chosen yet may be filled from the job. */
export const unnamed = (value: string | undefined) => !value?.trim() || /^Untitled\b/i.test(value.trim());
