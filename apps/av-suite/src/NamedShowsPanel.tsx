import { useEffect, useId, useRef, useState } from "react";
import {
  activeNamedShow,
  createNamedShow,
  duplicateNamedShow,
  ensureNamedShows,
  renameNamedShow,
  switchNamedShow,
  type NamedShow,
  type NamedShowsRegistry,
} from "./namedShows";

function readRegistry(): NamedShowsRegistry {
  return ensureNamedShows(localStorage);
}

export function NamedShowsSwitch({
  dirtyApps, onError,
}: {
  dirtyApps: string[];
  onError: (text: string) => void;
}) {
  const [registry, setRegistry] = useState(readRegistry);
  const active = registry.shows.find(show => show.id === registry.activeId);

  useEffect(() => {
    const refresh = () => setRegistry(readRegistry());
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);

  function change(id: string) {
    if (!id || id === registry.activeId) return;
    if (dirtyApps.length && !window.confirm(`Unsaved edits in ${dirtyApps.join(", ")} will be lost. Switch show?`)) {
      setRegistry(readRegistry());
      return;
    }
    try {
      switchNamedShow(localStorage, id);
      location.reload();
    } catch (error) {
      onError(error instanceof Error ? error.message : "The show could not be switched.");
      setRegistry(readRegistry());
    }
  }

  if (!active) return null;
  return <label className="suite-show-switch">
    <span className="suite-show-switch__label">Show</span>
    <select aria-label="Active show" data-named-show={active.id} value={active.id} onChange={event => change(event.target.value)}>
      {registry.shows.map(show => <option key={show.id} value={show.id}>{show.name}</option>)}
    </select>
  </label>;
}

export function NamedShowsMenu({
  dirtyApps, onStatus,
}: {
  dirtyApps: string[];
  onStatus: (text: string, error?: boolean) => void;
}) {
  const [registry, setRegistry] = useState(readRegistry);
  const [renameOpen, setRenameOpen] = useState(false);
  const active = registry.shows.find(show => show.id === registry.activeId) || activeNamedShow(localStorage);

  function refresh() { setRegistry(readRegistry()); }

  function guard(action: string, run: () => void) {
    if (dirtyApps.length && !window.confirm(`Unsaved edits in ${dirtyApps.join(", ")} will be lost. ${action}?`)) return;
    try { run(); }
    catch (error) { onStatus(error instanceof Error ? error.message : `${action} did not finish.`, true); refresh(); }
  }

  function startNew() {
    guard("Start a new show", () => {
      createNamedShow(localStorage);
      location.reload();
    });
  }

  function duplicate() {
    guard("Duplicate this show", () => {
      duplicateNamedShow(localStorage);
      location.reload();
    });
  }

  function switchTo(id: string) {
    if (!active || id === active.id) return;
    guard("Switch show", () => {
      switchNamedShow(localStorage, id);
      location.reload();
    });
  }

  return <div className="suite-named-shows">
    <p className="suite-named-shows__active">Active show: <strong>{active?.name || "Untitled show"}</strong></p>
    <label className="theme-label"><span>Switch show</span>
      <select aria-label="Switch show" value={active?.id || ""} onChange={event => switchTo(event.target.value)}>
        {registry.shows.map(show => <option key={show.id} value={show.id}>{show.name}</option>)}
      </select>
    </label>
    <button type="button" onClick={startNew}>New show</button>
    <button type="button" onClick={duplicate}>Duplicate show</button>
    <button type="button" onClick={() => setRenameOpen(true)}>Rename show</button>
    <RenameShowDialog open={renameOpen} show={active} onClose={() => { setRenameOpen(false); refresh(); }} onStatus={onStatus} />
  </div>;
}

function RenameShowDialog({
  open, show, onClose, onStatus,
}: {
  open: boolean;
  show: NamedShow | null;
  onClose: () => void;
  onStatus: (text: string, error?: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [name, setName] = useState(show?.name || "");
  const [error, setError] = useState("");

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) {
      setName(show?.name || "");
      setError("");
      node.showModal();
    }
    if (!open && node.open) node.close();
  }, [open, show?.name]);

  function close() {
    onClose();
  }

  function save() {
    try {
      const next = renameNamedShow(localStorage, name);
      onStatus(`Show renamed to ${next.name}.`);
      close();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The show could not be renamed.");
    }
  }

  return <dialog ref={dialog} className="suite-show-dialog" aria-labelledby={titleId} onCancel={event => { event.preventDefault(); close(); }} onClose={() => { if (open) close(); }}>
    <header>
      <h2 id={titleId}>Rename show</h2>
      <button type="button" aria-label="Close rename show" onClick={close}>Close</button>
    </header>
    <div className="suite-show-dialog__body">
      <label className="suite-show-dialog__file">Named show name
        <input aria-label="Named show name" value={name} maxLength={80} onChange={event => setName(event.target.value)} />
      </label>
      {error && <p className="suite-show-dialog__error" role="alert">{error}</p>}
    </div>
    <div className="suite-show-dialog__actions">
      <button type="button" onClick={close}>Cancel</button>
      <button type="button" onClick={save}>Save name</button>
    </div>
  </dialog>;
}
