import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const APP_DIR = join(dirname(fileURLToPath(import.meta.url)), "../..");

describe("packaged app", () => {
  it("ships the built-in presets where grid-manager looks for them", () => {
    const pkg = JSON.parse(readFileSync(join(APP_DIR, "package.json"), "utf-8"));
    const resources: Array<{ from: string; to: string }> = pkg.build.extraResources ?? [];
    // Resources/app.asar/out/main + ../../../presets = Resources/presets
    const presets = resources.find((r) => r.to === "presets");
    expect(presets).toBeDefined();
    // The welcome screen's Quick Start buttons
    for (const name of ["anti-drift-squad", "sparc-pipeline", "earning-factory"]) {
      expect(existsSync(join(APP_DIR, presets!.from, `${name}.json`))).toBe(true);
    }
  });
});
