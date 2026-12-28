import { describe, expect, it } from "vitest";
import { EXPORT_TARGETS, exportControl } from "./exportControl";

describe("console export control", () => {
  it("asks the operator to open a department when none is active", () => {
    expect(exportControl(null)).toEqual({
      label: "Export",
      help: "Open a department to export its file",
      ariaLabel: "Export",
      disabled: true,
      file: null,
    });
  });

  it("names every pack and the file that pack saves", () => {
    expect(EXPORT_TARGETS.map(target => target.id)).toEqual([
      "show-control", "audio", "video", "lighting", "infrastructure",
      "show-ops", "front-office", "shop", "calculator", "equipment-lab",
    ]);
    for (const target of EXPORT_TARGETS) {
      const control = exportControl({ id: target.id, label: target.label });
      expect(control.disabled).toBe(false);
      expect(control.label).toBe(`Export ${target.label}`);
      expect(control.ariaLabel).toBe(control.label);
      expect(control.file).toBe(target.file);
      expect(control.help).toBe(`Export the ${target.label} ${target.noun} as ${target.file}`);
      expect(control.help).toContain(target.label);
      expect(control.help).toContain(target.file);
      expect(control.label).not.toBe("Export show");
    }
  });
});
