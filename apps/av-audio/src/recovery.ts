import { useDraftRecovery, type RecoveryConfig } from "../../shared/av-console/recovery";
import { DRAFT_KEY, LAYOUT_KEY, parseDoc, type AudioDoc } from "./model";

const CONFIG: RecoveryConfig<AudioDoc> = { console: "audio", draftKey: DRAFT_KEY, layoutKey: LAYOUT_KEY, parse: parseDoc, label: doc => doc.title || "Audio", noun: "plan" };

export function useRecovery(doc: AudioDoc, dirty: boolean, baseline: string | null, initial: AudioDoc, update: (doc: AudioDoc) => void, notify: (message: string) => void) {
  return useDraftRecovery(CONFIG, doc, dirty, baseline, initial, update, notify);
}
