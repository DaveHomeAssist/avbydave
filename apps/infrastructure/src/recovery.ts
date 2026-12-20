import { useDraftRecovery, type RecoveryConfig } from "../../shared/av-console/recovery";
import { DRAFT_KEY, LAYOUT_KEY, parsePlan, type Plan } from "./model";

const CONFIG: RecoveryConfig<Plan> = { console: "infrastructure", draftKey: DRAFT_KEY, layoutKey: LAYOUT_KEY, parse: parsePlan, label: doc => doc.name || "Infrastructure", noun: "plan" };

export function useRecovery(doc: Plan, dirty: boolean, baseline: string | null, initial: Plan, update: (doc: Plan) => void, notify: (message: string) => void, canRestore: () => boolean) {
  return useDraftRecovery(CONFIG, doc, dirty, baseline, initial, update, notify, canRestore);
}
