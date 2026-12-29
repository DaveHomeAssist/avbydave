import type { PrintSheet } from "../../shared/av-console/printSheet";
import type { Document as ShowDocument, RecordRow } from "../../../show-ops/model.mjs";

/* The whole show on paper. The call sheet and tech rider keep their own sheets. */
export function printDoc(doc: ShowDocument): PrintSheet {
  const rows = (list: RecordRow[]) => list.map(row => [row.name, row.detail, row.status, row.blocker]);
  return { department: "Show Ops", title: doc.show, facts: [["Date", doc.date], ["Notes", doc.notes]], sections: [
    ...(doc.schedule?.days ?? []).map(day => ({ heading: `Schedule · ${[day.label, day.date].filter(Boolean).join(" · ")}`, columns: ["Room", "Start", "End", "Session", "Status"], rows: day.rooms.flatMap(room => room.sessions.map(session => [room.name, session.start, session.end, session.title, session.cancelled ? "Cancelled" : session.checked ? "Checked" : ""])) })),
    { heading: "Rooms", columns: ["Room", "Details", "Status"], rows: rows(doc.rooms) },
    { heading: "Crew", columns: ["Name", "Role", "Call", "Release", "Contact", "Details", "Status"], rows: doc.crew.map(row => [row.name, row.role, row.call, row.release, row.contact, row.detail, row.status]) },
    { heading: "Tasks", columns: ["Task", "Details", "Status", "Blocker"], rows: rows(doc.tasks) },
  ] };
}
