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

function createFakePty() {
  let onData: (data: string) => void = () => {};
  let onExit: (event: { exitCode: number }) => void = () => {};
  const written: string[] = [];
  return {
    pid: 4242,
    onData: (cb: typeof onData) => {
      onData = cb;
    },
    onExit: (cb: typeof onExit) => {
      onExit = cb;
    },
    write: (data: string) => {
      written.push(data);
    },
    resize: () => {},
    kill: () => {}, // like the real one, the exit event comes later
    written,
    sendData: (data: string) => onData(data),
    sendExit: (exitCode: number) => onExit({ exitCode }),
  };
}

describe("TerminalManager respawn", () => {
  let tm: TerminalManager;
  let ptys: Array<ReturnType<typeof createFakePty>>;

  beforeEach(() => {
    ptys = [];
    vi.spyOn(nodePty, "spawn").mockImplementation((() => {
      const pty = createFakePty();
      ptys.push(pty);
      return pty;
    }) as never);
    tm = new TerminalManager();
  });

  afterEach(() => {
    tm.killAll();
    tm.removeAllListeners();
    vi.restoreAllMocks();
  });

  it("keeps the new terminal when the killed one reports its exit late", () => {
    tm.spawn("pane-1", "/tmp");
    tm.kill("pane-1");
    tm.spawn("pane-1", "/tmp");

    ptys[0].sendExit(1);

    expect(tm.has("pane-1")).toBe(true);
    tm.write("pane-1", "claude\n");
    expect(ptys[1].written).toEqual(["claude\n"]);
  });

  it("reports the exit of a killed terminal once, before its pane is used again", () => {
    const exits: string[] = [];
    tm.on("exit", (payload: { paneId: string }) => exits.push(payload.paneId));
    tm.spawn("pane-1", "/tmp");
    tm.kill("pane-1");
    expect(exits).toEqual(["pane-1"]);

    tm.spawn("pane-1", "/tmp");
    ptys[0].sendExit(1);
    expect(exits).toEqual(["pane-1"]);
  });

  it("still removes a terminal that exits by itself", () => {
    const exits: number[] = [];
    tm.on("exit", (payload: { exitCode: number }) => exits.push(payload.exitCode));
    tm.spawn("pane-1", "/tmp");
    ptys[0].sendExit(0);
    expect(tm.has("pane-1")).toBe(false);
    expect(exits).toEqual([0]);
  });
});
