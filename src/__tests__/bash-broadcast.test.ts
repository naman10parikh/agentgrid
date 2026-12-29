import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const SCRIPT = fileURLToPath(new URL("../../agentgrid", import.meta.url));

// Stands in for tmux: one pane, and like tmux it refuses text whose last ";" is not escaped.
const TMUX_STUB = [
  "#!/bin/sh",
  String.raw`printf '%s\n' "$*" >> "$AG_LOG"`,
  `[ "$1" = display-message ] && echo @1`,
  `[ "$1" = list-panes ] && echo %1 0`,
  String.raw`for a in "$@"; do case "$a" in \;|*\\\;) ;; *\;) exit 1 ;; esac; done`,
  "exit 0",
  "",
].join("\n");

it("bash broadcast delivers a message that ends in a semicolon", () => {
  const home = mkdtempSync(join(tmpdir(), "agentgrid-broadcast-"));
  try {
    const bin = join(home, "bin");
    const log = join(home, "tmux.log");
    mkdirSync(bin);
    writeFileSync(join(bin, "tmux"), TMUX_STUB, { mode: 0o755 });
    execFileSync("bash", [SCRIPT, "broadcast", "run the tests;"], {
      encoding: "utf-8",
      stdio: "pipe",
      env: {
        ...process.env,
        HOME: home,
        TMUX: "test",
        AG_LOG: log,
        AGENTGRID_RUN_LOG: join(home, "runs.jsonl"),
        PATH: `${bin}:${process.env["PATH"]}`,
      },
    });
    expect(readFileSync(log, "utf-8")).toContain(
      String.raw`send-keys -t %1 -l -- run the tests\; ; send-keys -t %1 Enter`,
    );
    expect(readFileSync(join(home, "runs.jsonl"), "utf-8")).toContain('"note":"1 panes"');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
