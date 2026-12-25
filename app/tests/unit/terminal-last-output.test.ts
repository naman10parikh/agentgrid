import { createRequire } from "node:module";
import { describe, it, expect, vi, afterEach } from "vitest";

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

describe("TerminalManager last output", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends the last output before it reports the exit", () => {
    let sendData: (data: string) => void = () => {};
    let sendExit: (event: { exitCode: number }) => void = () => {};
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

    const tm = new TerminalManager();
    const events: string[] = [];
    tm.on("data", (payload: { data: string }) => events.push(`data ${payload.data}`));
    tm.on("exit", (payload: { exitCode: number }) => events.push(`exit ${payload.exitCode}`));

    tm.spawn("pane-1", "/tmp");
    sendData("open terminal failed");
    sendExit({ exitCode: 1 });

    expect(events).toEqual(["data open terminal failed", "exit 1"]);
  });
});
