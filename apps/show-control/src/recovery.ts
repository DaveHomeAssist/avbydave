import { useDraftRecovery, type RecoveryConfig } from "../../shared/av-console/recovery";
import { DRAFT_KEY, LAYOUT_KEY, parseRun, type CallingRun } from "./model";

const CONFIG: RecoveryConfig<CallingRun> = { console: "show-control", draftKey: DRAFT_KEY, layoutKey: LAYOUT_KEY, parse: parseRun, label: doc => doc.title || "Show Control", noun: "run" };

export function useRecovery(doc: CallingRun, dirty: boolean, baseline: string | null, initial: CallingRun, update: (doc: CallingRun) => void, notify: (message: string) => void) {
  return useDraftRecovery(CONFIG, doc, dirty, baseline, initial, update, notify);
}
