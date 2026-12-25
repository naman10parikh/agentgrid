import { describe, it, expect, vi } from "vitest";

type Payload = { paneId: string; data: string };
type Api = {
  terminal: { replayBuffer: (paneId: string, callback: (data: Payload) => void) => void };
};

const electron = vi.hoisted(() => ({
  api: null as unknown,
  listeners: new Map<string, (event: unknown, payload: unknown) => void>(),
}));

vi.mock("electron", () => ({
  contextBridge: {
    exposeInMainWorld: (_name: string, api: unknown) => {
      electron.api = api;
    },
  },
  ipcRenderer: {
    on: (channel: string, listener: (event: unknown, payload: unknown) => void) => {
      electron.listeners.set(channel, listener);
    },
    removeListener: () => {},
    invoke: async () => null,
    send: () => {},
  },
  webUtils: { getPathForFile: () => "" },
}));

import "../../src/preload/index";

const api = electron.api as Api;

function output(paneId: string, data: string): void {
  electron.listeners.get("terminal:data")!({}, { paneId, data });
}

function replay(paneId: string): string {
  let all = "";
  api.terminal.replayBuffer(paneId, ({ data }) => {
    all += data;
  });
  return all;
}

describe("preload terminal replay", () => {
  it("sets the terminal modes again after the output that set them was dropped", () => {
    output("p1", "\x1b[?1002h\x1b[?1049h\x1b[?2004h\x1b[?1000l\x1b[?1002h");
    for (let i = 0; i < 6; i++) output("p1", "x".repeat(100_000));

    const all = replay("p1");
    expect(all.startsWith("\x1b[")).toBe(true);
    expect(all).toContain("\x1b[?1049h");
    expect(all).toContain("\x1b[?2004h");
    // 1000l turns all mouse reporting off in xterm.js, so the later 1002h has to stay after it
    expect(all.indexOf("\x1b[?1002h")).toBeGreaterThan(all.indexOf("\x1b[?1000l"));
    // A second mount gets them too
    expect(replay("p1")).toContain("\x1b[?2004h");
  });

  it("replays short output unchanged", () => {
    output("p2", "\x1b[?2004hhello");
    expect(replay("p2")).toBe("\x1b[?2004hhello");
  });
});
