import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { execFileSync } from "node:child_process";

// Mock tmux itself: one pane, %1, which someone has scrolled back (copy mode).
vi.mock("node:child_process", () => ({
  execSync: vi.fn(() => ""),
  execFileSync: vi.fn((_cmd: string, args: string[]) => {
    if (args.includes("#{pane_in_mode}")) return "1\n";
    if (args[0] === "display-message") return "@1\n";
    if (args[0] === "list-panes") return "%1|@1|1|main:1.1|Docs";
    return "";
  }),
}));

import { cmdInject, cmdSend } from "../commands/send.js";

/** Every tmux call so far that types or pastes into a pane. */
function typed(): unknown[] {
  return vi
    .mocked(execFileSync)
    .mock.calls.map((c) => c[1])
    .filter((args) => ["send-keys", "paste-buffer"].includes(args?.[0] ?? ""));
}

describe("a pane in copy mode", () => {
  beforeEach(() => {
    vi.stubEnv("TMUX", "/tmp/test,0,0");
    vi.stubEnv("AGENTGRID_RUN_LOG", "/dev/null");
    vi.mocked(execFileSync).mockClear();
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(process, "exit").mockImplementation(() => {
      throw new Error("exit");
    });
  });

  afterEach(() => {
    vi.mocked(console.log).mockRestore();
    vi.mocked(console.error).mockRestore();
    vi.mocked(process.exit).mockRestore();
    vi.unstubAllEnvs();
  });

  it("gets no message from send, which exits 1", () => {
    expect(() => cmdSend("%1", "run the tests")).toThrow("exit");
    expect(process.exit).toHaveBeenCalledWith(1);
    expect(typed()).toEqual([]);
  });

  it("gets no message from inject, which exits 1", () => {
    expect(() => cmdInject("%1", { message: "run the tests" })).toThrow("exit");
    expect(process.exit).toHaveBeenCalledWith(1);
    expect(typed()).toEqual([]);
  });
});
