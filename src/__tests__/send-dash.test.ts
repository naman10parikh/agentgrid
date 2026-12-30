import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

// A stand-in tmux with one pane, %3, that writes down the text typed into it.
const TMUX = [
  "#!/bin/bash",
  'case "$1" in',
  '  display-message) case "$*" in *pane_in_mode*) echo 0 ;; *) echo @1 ;; esac ;;',
  '  list-panes) echo "%3|@1|1|main:1.1|Tests" ;;',
  '  send-keys) echo "$6" >> "$SENT" ;;',
  "esac",
].join("\n");

const argv = process.argv;
let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "agentgrid-dash-"));
  writeFileSync(join(dir, "tmux"), TMUX);
  chmodSync(join(dir, "tmux"), 0o755);
  vi.stubEnv("PATH", dir + delimiter + (process.env["PATH"] ?? ""));
  vi.stubEnv("SENT", join(dir, "sent"));
  vi.stubEnv("TMUX", "stand-in");
  vi.stubEnv("AGENTGRID_RUN_LOG", join(dir, "runs.jsonl"));
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(process, "exit").mockImplementation(() => {
    throw new Error("exit");
  });
});

afterEach(() => {
  process.argv = argv;
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

it("agentgrid send types a message that starts with a dash", async () => {
  process.argv = ["node", "agentgrid", "send", "%3", "- write the auth tests"];
  await import("../index.js");
  expect(readFileSync(join(dir, "sent"), "utf8")).toBe("- write the auth tests\n");
});
