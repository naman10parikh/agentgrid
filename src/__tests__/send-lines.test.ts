import { execFileSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendKeys } from "../lib/tmux.js";

// A stand-in tmux: it names two panes and writes down every other call, one line per call, a line break shown as " | ".
const TMUX = [
  "#!/bin/bash",
  'case "$1" in',
  "  display-message) echo @1 ;;",
  "  list-panes) echo %1 0; echo %2 0 ;;",
  "  *) line=\"$*\"; nl=$'\\n'; echo \"${line//$nl/ | }\" >> \"$SENT\" ;;",
  "esac",
].join("\n");
const MISSION = "Fix the login form.\nDo not touch the API.";

describe("a message of several lines", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "agentgrid-lines-"));
    writeFileSync(join(dir, "tmux"), TMUX);
    chmodSync(join(dir, "tmux"), 0o755);
    vi.stubEnv("PATH", dir + delimiter + (process.env["PATH"] ?? ""));
    vi.stubEnv("SENT", join(dir, "sent"));
    vi.stubEnv("TMUX", "stand-in");
    vi.stubEnv("HOME", dir);
    vi.stubEnv("AGENTGRID_RUN_LOG", join(dir, "runs.jsonl"));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  const sent = (): string[] => readFileSync(join(dir, "sent"), "utf8").trim().split("\n");

  it("goes into a pane as one paste, then Enter once (send, pane_send)", () => {
    expect(sendKeys("%1", MISSION, true)).toBe(true);
    expect(sent()).toHaveLength(1);
    expect(sent()[0]).toMatch(
      /^set-buffer -b (\S+) -- Fix the login form\. \| Do not touch the API\. ; paste-buffer -d -p -b \1 -t %1 ; send-keys -t %1 Enter$/,
    );
  });

  it("goes into every pane as one paste (broadcast, grid_broadcast)", () => {
    execFileSync("bash", [resolve("agentgrid"), "broadcast", MISSION], { stdio: "pipe" });
    expect(sent()).toHaveLength(2);
    sent().forEach((call, i) => {
      expect(call).toContain("paste-buffer -d -p -b");
      expect(call).toContain(`-t %${i + 1} ; send-keys -t %${i + 1} Enter`);
      expect(call).not.toContain("send-keys -t %" + (i + 1) + " -l");
    });
  });
});
