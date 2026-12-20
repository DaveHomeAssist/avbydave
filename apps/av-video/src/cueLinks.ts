// Show Control owns the cue list. Camera shots and playback cues can point at one of its cues by id.
// The saved run is read only here; Video never writes to Show Control.
export const SHOW_CONTROL = "sbd.showControl.v1";
export type CueRef = { id: string; number: string; label: string };
// null means there is no readable saved run, so links can be neither offered nor judged.
export function showControlCues(raw: string | null): CueRef[] | null {
  if (!raw) return null;
  try {
    const run = JSON.parse(raw) as { schema?: unknown; cues?: unknown };
    if (run?.schema !== "system-by-dave.show-control.v1" || !Array.isArray(run.cues)) return null;
    const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
    return run.cues.filter((cue): cue is Record<string, unknown> => Boolean(cue) && typeof cue === "object" && Boolean(text((cue as Record<string, unknown>).id)))
      .map(cue => ({ id: text(cue.id), number: text(cue.number), label: text(cue.action) }));
  } catch { return null; }
}
export const cueText = (cue: CueRef) => [cue.number, cue.label].filter(Boolean).join(" · ") || "Unnumbered cue";
export function cueGaps(row: { cueId?: string }, cues: CueRef[] | null): string[] {
  return row.cueId && cues && !cues.some(cue => cue.id === row.cueId) ? ["Linked cue was removed"] : [];
}
