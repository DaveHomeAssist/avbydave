/* Console export names the open department and the file that pack saves.
   The header button, Menu › Project export, and their help text share this. */

export type ExportTarget = {
  id: string;
  label: string;
  file: string;
  noun: string;
};

export const EXPORT_TARGETS: ExportTarget[] = [
  { id: "show-control", label: "Show Control", file: "show-control-backup.json", noun: "run" },
  { id: "audio", label: "Audio", file: "av-audio.json", noun: "plan" },
  { id: "video", label: "Video", file: "av-video.json", noun: "plan" },
  { id: "lighting", label: "Lighting", file: "av-lighting-plan.json", noun: "plan" },
  { id: "infrastructure", label: "Power, Network & Cable", file: "infrastructure-plan.json", noun: "plan" },
  { id: "show-ops", label: "Show Ops", file: "show-ops-backup.json", noun: "show" },
  { id: "front-office", label: "Front Office", file: "front-office.json", noun: "document" },
  { id: "shop", label: "The Shop", file: "the-shop-plan.json", noun: "plan" },
  { id: "calculator", label: "AV Calculator", file: "av-calculator-summary.txt", noun: "summary" },
  { id: "equipment-lab", label: "Equipment Lab", file: "equipment-lab-catalog.json", noun: "catalog" },
];

export type ExportControl = {
  label: string;
  help: string;
  ariaLabel: string;
  disabled: boolean;
  file: string | null;
};

const IDLE: ExportControl = {
  label: "Export",
  help: "Open a department to export its file",
  ariaLabel: "Export",
  disabled: true,
  file: null,
};

export function exportTarget(id: string | undefined): ExportTarget | undefined {
  return EXPORT_TARGETS.find(entry => entry.id === id);
}

export function exportControl(pack?: { id: string; label: string } | null): ExportControl {
  if (!pack) return IDLE;
  const target = exportTarget(pack.id);
  const department = pack.label;
  const file = target?.file ?? null;
  const noun = target?.noun ?? "file";
  const label = `Export ${department}`;
  const help = file
    ? `Export the ${department} ${noun} as ${file}`
    : `Export the ${department} file`;
  return { label, help, ariaLabel: label, disabled: false, file };
}
