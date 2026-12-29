import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Mock tmux itself: one pane, %4, labelled "Tests". Like the real tmux, capture-pane fails for a target it cannot find.
vi.mock("node:child_process", () => ({
  execSync: vi.fn(() => ""),
  execFileSync: vi.fn((_cmd: string, args: string[]) => {
    if (args[0] === "display-message") return "@1\n";
    if (args[0] === "list-panes") return "%4|@1|1|main:1.1|Tests\n";
    if (args[0] === "capture-pane" && args.includes("%4")) return "12 passed\n";
    throw new Error("can't find pane");
  }),
}));

import { cmdLogs } from "../commands/monitor.js";
import { cmdRead } from "../commands/send.js";

describe("cmdLogs", () => {
  beforeEach(() => {
    vi.stubEnv("TMUX", "/tmp/test,0,0");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("shows no line of the pane for -n 0", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    cmdRead("Tests", { lines: 0 });
    cmdLogs("Tests", { lines: 0 });
    expect(log.mock.calls.flat().join("\n")).not.toContain("12 passed");
    cmdRead("Tests", { lines: 1 });
    expect(log).toHaveBeenLastCalledWith("12 passed");
  });

  it("shows the output of a labelled pane, and exits 1 for a pane that does not exist", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const exit = vi.spyOn(process, "exit").mockImplementation(() => {
      throw new Error("exit");
    });

    cmdLogs("Tests");
    expect(log).toHaveBeenCalledWith("12 passed");

    expect(() => cmdLogs("%99")).toThrow("exit");
    expect(exit).toHaveBeenCalledWith(1);
    expect(String(error.mock.calls[0]?.[0])).toContain("No pane matches");
  });
});
