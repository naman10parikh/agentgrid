import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { execFileSync } from "node:child_process";

// Mock tmux itself: two windows, with "Docs" in both, "Tests" once and "Twin" twice in the other window.
vi.mock("node:child_process", () => ({
  execSync: vi.fn(() => ""),
  execFileSync: vi.fn((_cmd: string, args: string[]) => {
    // The command runs in pane %4 of window @2 in one test. The person looks at window @1.
    if (args[0] === "display-message") return args.includes("%4") && args.includes("#{window_id}") ? "@2\n" : "@1\n";
    if (args[0] !== "list-panes") return "";
    return [
      "%1|@1|1|main:1.1|Docs",
      "%2|@1|2|main:1.2|",
      "%3|@2|1|main:2.1|Docs",
      "%4|@2|2|main:2.2|Tests",
      "%5|@2|3|main:2.3|Twin",
      "%6|@2|4|main:2.4|Twin",
    ].join("\n");
  }),
}));

import { cmdSend } from "../commands/send.js";
import { resolvePane } from "../lib/tmux.js";

/** The arguments of every `tmux send-keys` call so far. */
function sentKeys(): unknown[] {
  return vi
    .mocked(execFileSync)
    .mock.calls.map((c) => c[1])
    .filter((args) => args?.[0] === "send-keys");
}

describe("resolvePane", () => {
  beforeEach(() => vi.stubEnv("TMUX_PANE", ""));
  afterEach(() => vi.unstubAllEnvs());

  it("finds a pane by id, ref, index and label", () => {
    expect(resolvePane("%4")).toBe("%4");
    expect(resolvePane("main:2.1")).toBe("%3");
    expect(resolvePane("2")).toBe("%2");
    expect(resolvePane(":.2")).toBe("%2");
    expect(resolvePane("Tests")).toBe("%4");
  });

  it("prefers a label in the current window", () => {
    expect(resolvePane("Docs")).toBe("%1");
  });

  it("takes an index and a label from the window the command runs in, not the one on screen", () => {
    vi.stubEnv("TMUX_PANE", "%4");
    expect(resolvePane("1")).toBe("%3");
    expect(resolvePane("Docs")).toBe("%3");
    vi.unstubAllEnvs();
  });

  it("refuses a label that names several panes, and a pane that does not exist", () => {
    expect(() => resolvePane("Twin")).toThrow("%5, %6");
    expect(() => resolvePane("%99")).toThrow("No pane matches");
    expect(() => resolvePane("main")).toThrow("No pane matches");
  });
});

describe("cmdSend", () => {
  beforeEach(() => {
    vi.stubEnv("TMUX", "/tmp/test,0,0");
    vi.stubEnv("TMUX_PANE", "");
    vi.stubEnv("AGENTGRID_RUN_LOG", "/dev/null");
    vi.mocked(execFileSync).mockClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("sends to the pane that has the label", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    cmdSend("Tests", "run them");
    expect(sentKeys()).toEqual([
      ["send-keys", "-t", "%4", "-l", "--", "run them", ";", "send-keys", "-t", "%4", "Enter"],
    ]);
    log.mockRestore();
  });

  it("exits 1 and sends nothing when no pane matches, or when the message is only spaces", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const exit = vi.spyOn(process, "exit").mockImplementation(() => {
      throw new Error("exit");
    });
    expect(() => cmdSend("%99", "hello")).toThrow("exit");
    expect(() => cmdSend("%4", " ")).toThrow("exit");
    expect(exit).toHaveBeenCalledWith(1);
    expect(sentKeys()).toEqual([]);
    exit.mockRestore();
    error.mockRestore();
  });
});
