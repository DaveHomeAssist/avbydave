import { useEffect, useId, useRef, useState } from "react";
import { download } from "../../shared/av-console/pack";
import {
  applyShowRestore,
  detectDepartmentFile,
  exportShowBundle,
  parseShowBundle,
  previewShowRestore,
  serializeShowBundle,
  SHOW_BUNDLE_FILE,
  type RestorePreview,
  type ShowBundle,
} from "./showBundle";
import { activeShowName, adoptLiveShow, ensureNamedShows } from "./namedShows";

export function ShowBundleDialog({
  open, dirtyApps, onClose, onStatus,
}: {
  open: boolean;
  dirtyApps: string[];
  onClose: () => void;
  onStatus: (text: string, error?: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const [preview, setPreview] = useState<RestorePreview | null>(null);
  const [bundle, setBundle] = useState<ShowBundle | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
  }, [open]);

  function reset() {
    setPreview(null); setBundle(null); setError(""); setBusy(false);
    if (fileInput.current) fileInput.current.value = "";
  }

  function close() {
    reset();
    onClose();
  }

  async function readFile(file: File) {
    setError(""); setPreview(null); setBundle(null);
    try {
      if (file.size > 20_000_000) throw new Error("That file is too large to restore. Nothing was changed.");
      const raw = await file.text();
      const department = detectDepartmentFile(raw);
      if (department) throw new Error(`This file is a ${department} backup. Import it from ${department}. Restore whole show needs an ${SHOW_BUNDLE_FILE} file. Nothing was changed.`);
      const next = parseShowBundle(raw);
      setBundle(next);
      setPreview(previewShowRestore(next, localStorage));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "This file could not be read. Nothing was changed.");
    }
  }

  function confirm() {
    if (!bundle || busy) return;
    setBusy(true);
    try {
      applyShowRestore(bundle, localStorage);
      adoptLiveShow(localStorage, bundle.showName);
      onStatus("Whole show restored. Reloading the console.");
      location.reload();
    } catch (caught) {
      setBusy(false);
      setError(caught instanceof Error ? caught.message : "Restore did not finish. Saved departments were left as they were.");
    }
  }

  return <dialog ref={dialog} className="suite-show-dialog" aria-labelledby={titleId} onCancel={event => { event.preventDefault(); close(); }} onClose={() => { if (open) close(); }}>
    <header>
      <h2 id={titleId}>Restore whole show</h2>
      <button type="button" aria-label="Close restore whole show" onClick={close}>Close</button>
    </header>
    <div className="suite-show-dialog__body" data-web2-scroll>
      <p>Choose an <strong>{SHOW_BUNDLE_FILE}</strong> file. This replaces saved department data in the active show. Theme, layout and other device preferences stay as they are.</p>
      <label className="suite-show-dialog__file">Whole-show file
        <input ref={fileInput} type="file" accept=".json,application/json" onChange={event => { const file = event.target.files?.[0]; if (file) void readFile(file); }} />
      </label>
      {error && <p className="suite-show-dialog__error" role="alert">{error}</p>}
      {preview && <div className="suite-show-preview" role="region" aria-label="Restore preview">
        <p><strong>{preview.showName || "Untitled show"}</strong> · exported {new Date(preview.exportedAt).toLocaleString()}</p>
        {dirtyApps.length > 0 && <p role="status">Unsaved edits in {dirtyApps.join(", ")} will be lost.</p>}
        <h3>In this file</h3>
        <ul>{preview.restoring.map(item => <li key={item.id}><strong>{item.label}</strong><span>{item.incomingSummary || item.summary}</span></li>)}</ul>
        <h3>Saved data this restore will replace</h3>
        {preview.replacing.length
          ? <ul>{preview.replacing.map(item => <li key={item.id}><strong>{item.label}</strong><span>{item.action === "clear" ? `Cleared · ${item.savedSummary || item.summary}` : item.savedSummary || item.summary}</span></li>)}</ul>
          : <p>This browser has no saved department data to replace.</p>}
      </div>}
    </div>
    <div className="suite-show-dialog__actions">
      <button type="button" onClick={close}>Cancel</button>
      <button type="button" className="primary" disabled={!bundle || busy} aria-busy={busy || undefined} onClick={confirm}>Confirm restore</button>
    </div>
  </dialog>;
}

export function exportWholeShow(onStatus: (text: string, error?: boolean) => void) {
  try {
    ensureNamedShows(localStorage);
    const bundle = exportShowBundle(localStorage);
    const named = activeShowName(localStorage);
    if (named) bundle.showName = named;
    download(SHOW_BUNDLE_FILE, serializeShowBundle(bundle));
    onStatus(`Whole show exported as ${SHOW_BUNDLE_FILE}.`);
  } catch (error) {
    onStatus(error instanceof Error ? error.message : "Whole show could not be exported.", true);
  }
}
