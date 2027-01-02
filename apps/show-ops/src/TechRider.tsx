import { useRef, useState } from "react";
import { LEGACY, SCHEMA, STORE as AUDIO_STORE, preview as previewAudio } from "../../av-audio/src/model";

const SAVED_AUDIO = "Saved Audio plan";
/* StagePlotter saves its open plot under this key (STORE in stage-plot.html). */
const PLOT_STORE = "stage-plot.v1";
const SAVED_PLOT = "Saved stage plot";
type Input = { channel: string; source: string; patch: string };
type PlotItem = { label: string; x: number; y: number; w: number; h: number; rotation: number };
type RiderPlot = { name: string; items: PlotItem[] };

// StagePlotter exports written before 2026-12-20 carry the older schema name.
const PLOT_SCHEMAS = ["system-by-dave.stageplotter.v1", "system-by-dave.plotforge.v1"];

function readPlot(raw: string): RiderPlot {
  const data = JSON.parse(raw);
  if (!PLOT_SCHEMAS.includes(data?.schema) || !Array.isArray(data.items) || !data.items.length || data.items.length > 80) throw Error("Choose a StagePlotter JSON export with 1 to 80 items.");
  const items: PlotItem[] = data.items.map((item: PlotItem) => {
    if (!item || typeof item.label !== "string" || !item.label.trim() || item.label.length > 60 ||
        ![item.x, item.y, item.w, item.h, item.rotation].every(Number.isFinite) ||
        item.x < 0 || item.y < 0 || item.w <= 0 || item.h <= 0 || item.x + item.w > 100.001 || item.y + item.h > 100.001 ||
        Math.abs(item.rotation) > 180) throw Error("One plot item has invalid geometry or a missing label. Check the StagePlotter export.");
    return { label: item.label, x: item.x, y: item.y, w: item.w, h: item.h, rotation: item.rotation };
  });
  return { name: typeof data.meta?.showName === "string" ? data.meta.showName : "", items };
}

async function readInputs(raw: string, name: string): Promise<Input[]> {
  const data = JSON.parse(raw);
  const legacyRows = data?.rows;
  const recognizedLegacy = data?.schema === LEGACY[0].key || (!data?.schema && Array.isArray(legacyRows) &&
    legacyRows.some(row => row && typeof row === "object" && ("source" in row || "ch" in row || "patch" in row)));
  if (data?.schema !== SCHEMA && !recognizedLegacy) throw Error("Choose an Audio plan or an Input List JSON export.");
  const result = await previewAudio(raw, name, LEGACY[0]);
  const channels = result.restore?.channels || result.channels;
  if (!channels.length) throw Error("The selected plan has no audio inputs.");
  return channels.map(row => ({
    channel: String(row.channel ?? ""), source: String(row.source ?? ""),
    patch: [row.stagebox, row.input].filter(Boolean).join(" / "),
  }));
}

function StageDiagram({ plot }: { plot: RiderPlot }) {
  return <div><svg viewBox="0 0 640 360" role="img" aria-label={"Stage plot, upstage at top. " + plot.items.map((item, i) => (i + 1) + ". " + item.label).join(", ")} width="100%">
    <rect width="640" height="360" fill="#fff" stroke="#222" strokeWidth="2" />
    {plot.items.map((item, i) => {
      const x = item.x * 6.4, y = item.y * 3.6, w = item.w * 6.4, h = item.h * 3.6;
      return <g key={i}><rect x={x} y={y} width={w} height={h} transform={'rotate(' + item.rotation + ' ' + (x + w / 2) + ' ' + (y + h / 2) + ')'} fill="#e5ebed" fillOpacity=".75" stroke="#25343c" />
        <text x={x + w / 2} y={y + h / 2} dominantBaseline="middle" textAnchor="middle" fontSize="16" fontFamily="sans-serif" fontWeight="700" fill="#111">{i + 1}</text></g>;
    })}
  </svg><p className="rider-key">{plot.items.map((item, i) => (i + 1) + ". " + item.label).join("  ·  ")}</p></div>;
}

function printableRider(preview: HTMLElement, title: string): boolean {
  const page = window.open("", "_blank");
  if (!page) return false;
  page.opener = null;
  const doc = page.document;
  doc.title = title + " · Tech rider";
  doc.documentElement.lang = "en";
  const css = doc.createElement("style");
  css.textContent = `@page{size:letter portrait;margin:14mm}*{box-sizing:border-box}
    body{margin:0;font:10pt/1.25 Arial,sans-serif;color:#111;background:white}
    article{width:180mm;display:flow-root;overflow-wrap:anywhere}
    h1{font-size:17pt;margin:0 0 2mm}h2{font-size:11pt;margin:3mm 0 1mm}
    p{margin:1mm 0;white-space:pre-line}table{width:100%;border-collapse:collapse;font-size:9pt}
    td,th{text-align:left;vertical-align:top;border-bottom:1px solid #aaa;padding:1mm 2mm}
    svg{display:block;width:115mm;max-width:100%;height:auto}.rider-key{font-size:9pt}
    aside{margin:4mm 0}button{padding:.6rem;font:inherit}
    @media screen{body{padding:4mm}article{max-width:100%}}
    @media print{aside{display:none}}`;
  doc.head.append(css);
  const sheet = doc.importNode(preview, true);
  sheet.hidden = false;
  doc.body.append(sheet);
  const controls = doc.createElement("aside");
  const button = doc.createElement("button");
  button.textContent = "Print rider";
  const note = doc.createElement("p");
  function checkFit() {
    // Measure the actual print width, independently of the phone viewport.
    sheet.style.maxWidth = "none";
    const limit = 245 * 96 / 25.4;
    const fits = sheet.getBoundingClientRect().height <= limit;
    sheet.style.removeProperty("max-width");
    button.disabled = !fits;
    note.textContent = fits ? "One US Letter page at 100% scale." : "This draft exceeds one page. Return to Show Ops, select fewer inputs or plot items, or shorten the needs.";
    return fits;
  }
  button.addEventListener("click", () => { if (checkFit()) page.print(); });
  controls.append(note, button); doc.body.append(controls); checkFit();
  return true;
}

export function useTechRider(show: string, date: string) {
  const [inputs, setInputs] = useState<Input[]>([]);
  const [plot, setPlot] = useState<RiderPlot>({ name: "", items: [] });
  const [pickedInputs, setPickedInputs] = useState<number[]>([]);
  const [pickedItems, setPickedItems] = useState<number[]>([]);
  const [needs, setNeeds] = useState("");
  const [message, setMessage] = useState("");
  const [inputFile, setInputFile] = useState("");
  const reading = useRef({ inputs: 0, plot: 0 });
  function clear() {
    reading.current.inputs++; reading.current.plot++;
    setInputs([]); setPickedInputs([]); setInputFile("");
    setPlot({ name: "", items: [] }); setPickedItems([]); setNeeds(""); setMessage("");
  }
  const selectedInputs = inputs.filter((_, i) => pickedInputs.includes(i));
  const selectedPlot = { ...plot, items: plot.items.filter((_, i) => pickedItems.includes(i)) };
  /* Read only: the Audio plan saved in this browser is never changed from here. */
  async function useSavedAudio() {
    const request = ++reading.current.inputs;
    try {
      let raw: string | null = null;
      try { raw = localStorage.getItem(AUDIO_STORE); } catch { /* storage unavailable */ }
      if (!raw) throw Error("No Audio plan is saved in this browser. Save one in Audio, or choose an export.");
      const rows = await readInputs(raw, SAVED_AUDIO);
      if (request !== reading.current.inputs) return;
      setInputs(rows); setInputFile(SAVED_AUDIO); setPickedInputs(rows.map((_, i) => i)); setMessage("");
    } catch (error) {
      if (request !== reading.current.inputs) return;
      setMessage(error instanceof SyntaxError ? "The saved Audio plan is unreadable. Open Audio to recover it, or choose an export." : error instanceof Error ? error.message : "Could not read the saved Audio plan.");
    }
  }
  /* Read only: the plot saved by StagePlotter is never changed from here. */
  function useSavedPlot() {
    reading.current.plot++;
    try {
      let raw: string | null = null;
      try { raw = localStorage.getItem(PLOT_STORE); } catch { /* storage unavailable */ }
      if (!raw) throw Error("No stage plot is saved in this browser. Make one in StagePlotter, or choose an export.");
      const saved = JSON.parse(raw);
      if (Array.isArray(saved?.items) && !saved.items.length) throw Error("The saved stage plot is empty. Add items in StagePlotter, or choose an export.");
      let value: RiderPlot;
      try { value = readPlot(raw); } catch { throw new SyntaxError(); }
      setPlot({ ...value, name: value.name ? value.name + " · " + SAVED_PLOT : SAVED_PLOT });
      setPickedItems(value.items.map((_, i) => i)); setMessage("");
    } catch (error) {
      setMessage(error instanceof SyntaxError ? "The saved stage plot is unreadable. Open StagePlotter to check it, or choose an export." : error instanceof Error ? error.message : "Could not read the saved stage plot.");
    }
  }
  async function importFile(file: File, kind: "inputs" | "plot") {
    const request = ++reading.current[kind];
    try {
      if (file.size > 5000000) throw Error("Choose an export smaller than 5 MB.");
      const raw = await file.text();
      if (kind === "inputs") {
        const rows = await readInputs(raw, file.name);
        if (request !== reading.current[kind]) return;
        setInputs(rows); setInputFile(file.name); setPickedInputs(rows.map((_, i) => i));
      } else {
        const value = readPlot(raw);
        if (request !== reading.current[kind]) return;
        setPlot(value); setPickedItems(value.items.map((_, i) => i));
      }
      setMessage("");
    } catch (error) {
      if (request === reading.current[kind]) setMessage(error instanceof Error ? error.message : "Could not read this export.");
    }
  }
  function fileField(kind: "inputs" | "plot", label: string) {
    return <label>{label}<input type="file" accept=".json,application/json" onChange={event => {
      const file = event.target.files?.[0]; event.target.value = ""; if (file) void importFile(file, kind);
    }} /></label>;
  }
  function include(set: number[], position: number) {
    return set.includes(position) ? set.filter(i => i !== position) : [...set, position];
  }
  const editor = <section className="ops-rider" aria-label="One-page tech rider"><h2>Tech rider</h2>
    <p>Combine the saved Audio plan or an Audio or Input List export, the saved stage plot or a StagePlotter export, and the production needs for this show. The draft stays open for this session. Use the print preview to save a PDF.</p>
    <button type="button" onClick={() => void useSavedAudio()}>Use saved Audio plan</button>
    {fileField("inputs", "Audio inputs JSON")}
    {inputs.length > 0 && <details><summary>{pickedInputs.length} of {inputs.length} inputs · {inputFile}</summary>{inputs.map((row, i) => <label className="ops-check-choice" key={i}><input type="checkbox" checked={pickedInputs.includes(i)} onChange={() => setPickedInputs(current => include(current, i))} />{row.channel} · {row.source || "Unnamed source"}</label>)}</details>}
    <button type="button" onClick={useSavedPlot}>Use saved stage plot</button>
    {fileField("plot", "StagePlotter JSON")}
    {plot.items.length > 0 && <details><summary>{pickedItems.length} of {plot.items.length} plot items · {plot.name || "Stage plot"}</summary>{plot.items.map((row, i) => <label className="ops-check-choice" key={i}><input type="checkbox" checked={pickedItems.includes(i)} onChange={() => setPickedItems(current => include(current, i))} />{row.label}</label>)}</details>}
    <label>Production needs<textarea rows={3} value={needs} onChange={event => setNeeds(event.target.value)} /></label>
    <button type="button" disabled={!show.trim() || !selectedInputs.length || !selectedPlot.items.length || !needs.trim()} onClick={event => {
      const content = event.currentTarget.closest("section")?.querySelector("article");
      if (content && !printableRider(content, show)) setMessage("Allow a new tab to open the rider.");
    }}>Preview printable rider</button>
    <p>Name the show, include at least one input and plot item, and enter production needs. The print preview checks the page length.</p>
    {message && <p role="alert">{message}</p>}
    <article hidden><h1>{show} · Tech rider</h1>{date && <p>{date}</p>}
      <h2>Audio inputs</h2><table><thead><tr><th>Ch</th><th>Source</th><th>Patch</th></tr></thead><tbody>{selectedInputs.map((row, i) => <tr key={i}><td>{row.channel}</td><td>{row.source}</td><td>{row.patch}</td></tr>)}</tbody></table>
      <h2>Stage plot</h2><p>Upstage at top · Audience at bottom</p><StageDiagram plot={selectedPlot} />
      <h2>Production needs</h2><p>{needs}</p>
    </article>
  </section>;
  return { editor, clear };
}
