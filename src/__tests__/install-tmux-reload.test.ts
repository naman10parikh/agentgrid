import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

const script = fileURLToPath(new URL("../../install.sh", import.meta.url));
let home = "";

afterEach(() => {
  rmSync(home, { recursive: true, force: true });
});

describe("install.sh and a running tmux", () => {
  it("loads the new config into the server that is already running", () => {
    home = mkdtempSync(join(tmpdir(), "agentgrid-reload-"));
    const bin = join(home, "bin");
    mkdirSync(bin);
    // A stand-in tmux that writes down how it was called.
    writeFileSync(join(bin, "tmux"), '#!/bin/sh\necho "$@" >> "$HOME/tmux-calls"\necho "tmux 3.4"\n', { mode: 0o755 });

    execFileSync("bash", [script], {
      stdio: "ignore",
      env: { ...process.env, HOME: home, PATH: `${bin}:${process.env["PATH"] ?? ""}` },
    });

    const conf = join(home, ".tmux.conf");
    expect(readFileSync(conf, "utf8")).toContain("pane-base-index 1");
    expect(readFileSync(join(home, "tmux-calls"), "utf8").split("\n")).toContain(`source-file ${conf}`);
  }, 30_000);
});
