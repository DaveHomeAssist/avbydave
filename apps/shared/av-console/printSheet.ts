/* Printable sheets. A department describes its document as a title, a few facts
   and tables (each pack's src/print.ts); this opens that as a plain page with no
   app controls. Blank columns are left off so a sheet stays short. */
export type PrintSection = { heading: string; columns: readonly string[]; rows: readonly (readonly unknown[])[]; note?: string };
export type PrintSheet = { department: string; title: string; facts?: readonly (readonly [string, unknown])[]; sections: readonly PrintSection[] };

export const printText = (value: unknown) => value === null || value === undefined ? "" : String(value).trim();

/* Sections with no rows go, and so does any column nobody filled in. The first
   column stays: it names the row. */
export function compact(sections: readonly PrintSection[]): { heading: string; note: string; columns: string[]; rows: string[][] }[] {
  return sections.filter(section => section.rows.length).map(section => {
    const rows = section.rows.map(row => section.columns.map((_, index) => printText(row[index])));
    const keep = section.columns.map((_, index) => index === 0 || rows.some(row => row[index]));
    return { heading: section.heading, note: printText(section.note), columns: section.columns.filter((_, index) => keep[index]), rows: rows.map(row => row.filter((_, index) => keep[index])) };
  });
}
/* Only a cell with an unbroken run this long may split inside a word; the rest wrap at spaces. */
export const hasLongWord = (text: string) => /\S{25}/.test(text);
export const isWide = (sections: readonly { columns: readonly string[] }[]) => sections.some(section => section.columns.length > 7);

const css = (wide: boolean) => `@page{size:${wide ? "landscape" : "portrait"};margin:12mm}*{box-sizing:border-box}
  body{margin:0;font:${wide ? "8.5pt" : "10pt"}/1.3 Arial,sans-serif;color:#111;background:white;overflow-wrap:break-word}
  h1{font-size:17pt;margin:0 0 1mm}h2{font-size:12pt;margin:5mm 0 1mm;break-after:avoid}p{margin:0 0 1mm;white-space:pre-wrap}
  table{width:100%;border-collapse:collapse}thead{display:table-header-group}tr{break-inside:avoid}
  th,td{text-align:left;vertical-align:top;border-bottom:1px solid #999;padding:1.2mm 2mm 1.2mm 0;white-space:pre-wrap}
  .long{overflow-wrap:anywhere}td:first-child{font-weight:700}aside{margin-top:6mm}button{min-height:44px;padding:.6rem 1rem;font:inherit;font-size:12pt}
  @media screen{body{padding:6mm;max-width:${wide ? "297mm" : "210mm"}}}
  @media print{aside{display:none}}`;

/* False when the browser blocked the new tab. */
export function openPrintSheet(sheet: PrintSheet): boolean {
  const page = window.open("", "_blank");
  if (!page) return false;
  page.opener = null;
  const doc = page.document;
  const add = (parent: Element, tag: string, text = "") => { const node = doc.createElement(tag); if (text) node.textContent = text; parent.append(node); return node; };
  const sections = compact(sheet.sections);
  const title = printText(sheet.title) || "Untitled";
  doc.title = `${title} · ${sheet.department}`; doc.documentElement.lang = "en";
  add(doc.head, "style", css(isWide(sections)));
  const main = add(doc.body, "main");
  add(main, "h1", title);
  add(main, "p", sheet.department);
  for (const [name, value] of sheet.facts ?? []) if (printText(value)) add(main, "p", `${name}: ${printText(value)}`);
  for (const section of sections) {
    add(main, "h2", section.heading);
    if (section.note) add(main, "p", section.note);
    const table = add(main, "table"), head = add(add(table, "thead"), "tr"), body = add(table, "tbody");
    for (const column of section.columns) add(head, "th", column).setAttribute("scope", "col");
    for (const row of section.rows) { const line = add(body, "tr"); for (const cell of row) { const box = add(line, "td", cell); if (hasLongWord(cell)) box.className = "long"; } }
  }
  if (!sections.length) add(main, "p", "Nothing recorded yet.");
  const button = add(add(doc.body, "aside"), "button", "Print") as HTMLButtonElement;
  button.type = "button"; button.addEventListener("click", () => page.print());
  return true;
}
