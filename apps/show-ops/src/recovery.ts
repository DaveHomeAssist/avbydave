import { useDraftRecovery, type RecoveryConfig } from "../../shared/av-console/recovery";
import { DRAFT_KEY, LAYOUT_KEY, parseDocument, type ShowDocument } from "./model";

const CONFIG: RecoveryConfig<ShowDocument> = { console: "show-ops", draftKey: DRAFT_KEY, layoutKey: LAYOUT_KEY, parse: parseDocument, label: doc => doc.show || "Show Ops", noun: "show" };

export function useRecovery(doc: ShowDocument, dirty: boolean, baseline: string | null, initial: ShowDocument, update: (doc: ShowDocument) => void, notify: (message: string) => void) {
  return useDraftRecovery(CONFIG, doc, dirty, baseline, initial, update, notify);
}
