import { useEffect, useId, useRef, useState } from "react";
import {
  applyExampleShow,
  EXAMPLE_SHOW_ACTION,
  EXAMPLE_SHOW_DATE,
  EXAMPLE_SHOW_NAME,
  EXAMPLE_SHOW_VENUE,
  previewExampleShowLoad,
} from "./exampleShow";
import type { RestorePreview } from "./showBundle";

export function ExampleShowDialog({
  open, dirtyApps, onClose, onStatus,
}: {
  open: boolean;
  dirtyApps: string[];
  onClose: () => void;
  onStatus: (text: string, error?: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [preview, setPreview] = useState<RestorePreview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) {
      setError("");
      setBusy(false);
      try { setPreview(previewExampleShowLoad(localStorage)); }
      catch (caught) {
        setPreview(null);
        setError(caught instanceof Error ? caught.message : "Saved work could not be checked. Nothing was changed.");
      }
      node.showModal();
    }
    if (!open && node.open) node.close();
  }, [open]);

  function close() {
    setPreview(null); setError(""); setBusy(false);
    onClose();
  }

  function confirm() {
    if (busy) return;
    setBusy(true);
    try {
      try { localStorage.setItem("sbd.avSuite.intro.v1", "dismissed"); } catch { /* dismissed for this visit */ }
      applyExampleShow(localStorage);
      onStatus(`${EXAMPLE_SHOW_NAME} loaded. Reloading the console.`);
      location.assign("/av/?app=show-ops");
    } catch (caught) {
      setBusy(false);
      setError(caught instanceof Error ? caught.message : "The example show could not be loaded. Saved departments were left as they were.");
    }
  }

  return <dialog ref={dialog} className="suite-show-dialog" aria-labelledby={titleId} data-example-show-dialog onCancel={event => { event.preventDefault(); close(); }} onClose={() => { if (open) close(); }}>
    <header>
      <h2 id={titleId}>{EXAMPLE_SHOW_ACTION}</h2>
      <button type="button" aria-label="Close example show" onClick={close}>Close</button>
    </header>
    <div className="suite-show-dialog__body" data-web2-scroll>
      <p>This loads the fictional <strong>{EXAMPLE_SHOW_NAME}</strong> at {EXAMPLE_SHOW_VENUE} on {EXAMPLE_SHOW_DATE} into Show Ops, Audio and Video. Theme, layout and other device preferences stay as they are.</p>
      {dirtyApps.length > 0 && <p role="status">Unsaved edits in {dirtyApps.join(", ")} will be lost.</p>}
      {error && <p className="suite-show-dialog__error" role="alert">{error}</p>}
      {preview && <div className="suite-show-preview" role="region" aria-label="Example show preview">
        <h3>Example show this load will apply</h3>
        <ul>{preview.restoring.map(item => <li key={item.id}><strong>{item.label}</strong><span>{item.incomingSummary || item.summary}</span></li>)}</ul>
        <h3>Saved data this load will replace</h3>
        {preview.replacing.length
          ? <ul>{preview.replacing.map(item => <li key={item.id}><strong>{item.label}</strong><span>{item.action === "clear" ? `Cleared · ${item.savedSummary || item.summary}` : item.savedSummary || item.summary}</span></li>)}</ul>
          : <p>This browser has no saved department data to replace.</p>}
      </div>}
    </div>
    <div className="suite-show-dialog__actions">
      <button type="button" onClick={close}>Cancel</button>
      <button type="button" className="primary" disabled={busy || Boolean(error)} aria-busy={busy || undefined} onClick={confirm}>Confirm load</button>
    </div>
  </dialog>;
}
