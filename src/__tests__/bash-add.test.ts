import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const SCRIPT = fileURLToPath(new URL("../../agentgrid", import.meta.url));

// Stands in for tmux: writes each call to a file. This command's window is @1, and the pane it adds is %9.
const TMUX_STUB = [
  "#!/bin/sh",
  String.raw`printf '%s\n' "$*" >> "$AG_LOG"`,
  'case "$1" in display-message) echo @1 ;; split-window) echo %9 ;; esac',
  "exit 0",
  "",
].join("\n");

it("bash add starts an agent that carries its own flags", () => {
  const home = mkdtempSync(join(tmpdir(), "agentgrid-add-"));
  try {
    const bin = join(home, "bin");
    const log = join(home, "tmux.log");
    mkdirSync(bin);
    writeFileSync(join(bin, "tmux"), TMUX_STUB, { mode: 0o755 });
    writeFileSync(join(bin, "claude"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
    execFileSync("bash", [SCRIPT, "add", "right", "claude --model opus"], {
      encoding: "utf-8",
      stdio: "pipe",
      env: {
        ...process.env,
        HOME: home,
        TMUX: "test",
        AG_LOG: log,
        PATH: `${bin}:${process.env["PATH"]}`,
      },
    });
    expect(readFileSync(log, "utf-8")).toContain(
      "send-keys -t %9 claude --model opus --effort max Enter",
    );
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
