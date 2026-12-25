import { createRequire } from "node:module";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../../src/main/tmux-helper", () => ({
  tmuxExec: () => "",
  tmuxSessionName: (paneId: string) => `ag-${paneId}`,
  writeSessionMeta: () => {},
  deleteSessionMeta: () => {},
  hasSession: () => false,
  killSession: () => {},
  killAllSessions: () => {},
  getTmuxBin: () => "tmux",
  SOCKET_NAME: "agentgrid-test",
}));

import { TerminalManager } from "../../src/main/terminal-manager";

// terminal-manager loads node-pty with require, so spy on that same module object
const nodePty = createRequire(import.meta.url)("node-pty") as typeof import("node-pty");

describe("TerminalManager early resize", () => {
  let tm: TerminalManager;
  let sizes: Array<{ cols?: number; rows?: number }>;

  beforeEach(() => {
    sizes = [];
    vi.spyOn(nodePty, "spawn").mockImplementation(((
      _file: string,
      _args: string[],
      opts: { cols?: number; rows?: number },
    ) => {
      sizes.push({ cols: opts.cols, rows: opts.rows });
      return {
        pid: 4242,
        onData: () => {},
        onExit: () => {},
        write: () => {},
        resize: () => {},
        kill: () => {},
      };
    }) as never);
    tm = new TerminalManager();
  });

  afterEach(() => {
    tm.killAll();
    tm.removeAllListeners();
    vi.restoreAllMocks();
  });

  it("spawns a pane at the size sent before its terminal existed", () => {
    tm.resize("pane-2", 120, 40);
    tm.spawn("pane-2", "/tmp", 80, 24);
    expect(sizes).toEqual([{ cols: 120, rows: 40 }]);
  });

  it("keeps the pane's size across a restart", () => {
    tm.spawn("pane-1", "/tmp", 80, 24);
    tm.resize("pane-1", 100, 30);
    tm.kill("pane-1");
    tm.spawn("pane-1", "/tmp", 80, 24);
    expect(sizes).toEqual([
      { cols: 80, rows: 24 },
      { cols: 100, rows: 30 },
    ]);
  });
});
