import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const SCRIPT = fileURLToPath(new URL("../../agentgrid", import.meta.url));

it("bash launch reports success once the preset's panes are started", () => {
  const home = mkdtempSync(join(tmpdir(), "agentgrid-launch-"));
  try {
    const bin = join(home, "bin");
    const presets = join(home, ".agentgrid", "presets");
    mkdirSync(bin);
    mkdirSync(presets, { recursive: true });
    // Stand-ins, so no real tmux or grid is touched.
    for (const name of ["tmux", "agentgrid"]) {
      writeFileSync(join(bin, name), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
    }
    writeFileSync(
      join(presets, "team.json"),
      JSON.stringify({ panes: [{ name: "Tests", agent: "claude" }] }),
    );
    const out = execFileSync("bash", [SCRIPT, "launch", "team"], {
      encoding: "utf-8",
      stdio: "pipe",
      env: { ...process.env, HOME: home, TMUX: "test", PATH: `${bin}:${process.env["PATH"]}` },
    });
    expect(out).toContain("Launched 1 panes from 'team'");
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}, 20000);
