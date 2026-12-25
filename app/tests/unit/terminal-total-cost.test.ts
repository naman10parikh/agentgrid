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

describe("TerminalManager total cost", () => {
  let tm: TerminalManager;
  let sendData: (data: string) => void;
  let sendExit: (event: { exitCode: number }) => void;

  beforeEach(() => {
    vi.spyOn(nodePty, "spawn").mockImplementation((() => ({
      pid: 4242,
      onData: (cb: typeof sendData) => {
        sendData = cb;
      },
      onExit: (cb: typeof sendExit) => {
        sendExit = cb;
      },
      write: () => {},
      resize: () => {},
      kill: () => {},
    })) as never);
    tm = new TerminalManager();
  });

  afterEach(() => {
    tm.killAll();
    tm.removeAllListeners();
    vi.restoreAllMocks();
  });

  it("keeps what a pane has used when the pane restarts and when it exits", () => {
    tm.spawn("pane-1", "/tmp");
    sendData("one two three four five six seven eight nine ten");
    const before = tm.getTotalCost();
    const comparison = tm.getCostComparison();
    expect(before.tokens).toBe(13);

    tm.kill("pane-1");
    tm.spawn("pane-1", "/tmp");
    expect(tm.getTotalCost()).toEqual(before);
    expect(tm.getCostComparison()).toEqual(comparison);

    sendData("one two three four five six seven eight nine ten");
    sendExit({ exitCode: 0 });
    expect(tm.getTotalCost().tokens).toBe(26);
  });
});
