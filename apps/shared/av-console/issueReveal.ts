import { useEffect, useRef } from "react";

/* After All issues opens a source panel, the pack selects and focuses that row. */
export const ISSUE_REVEAL_EVENT = "sbd:issue-reveal";
export type IssueRevealDetail = { pack: string; panel: string; recordId: string };

export function revealIssueRecord(detail: IssueRevealDetail) {
  if (typeof window === "undefined" || typeof CustomEvent !== "function") return;
  window.dispatchEvent(new CustomEvent<IssueRevealDetail>(ISSUE_REVEAL_EVENT, { detail }));
}

export function focusIssueRecord(recordId: string, scope: ParentNode = document, panel?: string): boolean {
  if (!recordId || typeof CSS === "undefined" || typeof CSS.escape !== "function") return false;
  const root = panel ? scope.querySelector(`[data-panel="${CSS.escape(panel)}"]`) : scope;
  if (!root) return false;
  const match = (id: string) => root.querySelector<HTMLElement>(`[data-record-id="${CSS.escape(id)}"]`);
  const node = match(recordId) || (recordId.includes(":") ? match(recordId.slice(0, recordId.indexOf(":"))) : null);
  if (!node) return false;
  for (const previous of Array.from(document.querySelectorAll(".is-issue-source"))) previous.classList.remove("is-issue-source");
  node.classList.add("is-issue-source");
  node.scrollIntoView({ block: "nearest", inline: "nearest" });
  const focusable = node.matches("button, a, input, select, textarea, [tabindex]") ? node : node.querySelector<HTMLElement>("button, input, select, textarea, [tabindex]");
  (focusable || node).focus({ preventScroll: true });
  return true;
}

export function useIssueReveal(pack: string, onReveal: (detail: IssueRevealDetail) => void) {
  const handler = useRef(onReveal);
  handler.current = onReveal;
  useEffect(() => {
    const receive = (event: Event) => {
      const detail = (event as CustomEvent<IssueRevealDetail>).detail;
      if (!detail || detail.pack !== pack || typeof detail.recordId !== "string" || !detail.recordId) return;
      handler.current(detail);
      const attempt = (left: number) => {
        if (focusIssueRecord(detail.recordId, document, detail.panel) || left <= 0) return;
        requestAnimationFrame(() => attempt(left - 1));
      };
      requestAnimationFrame(() => attempt(12));
    };
    window.addEventListener(ISSUE_REVEAL_EVENT, receive);
    return () => window.removeEventListener(ISSUE_REVEAL_EVENT, receive);
  }, [pack]);
}
