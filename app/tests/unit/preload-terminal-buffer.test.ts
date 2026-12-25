import { describe, it, expect, vi, beforeAll } from "vitest";

type Payload = { paneId: string; data: string };

const electron = vi.hoisted(() => ({
  listeners: new Map<string, (event: unknown, payload: unknown) => void>(),
  api: null as any,
}));

vi.mock("electron", () => ({
  ipcRenderer: {
    on: (channel: string, listener: (event: unknown, payload: unknown) => void) => {
      electron.listeners.set(channel, listener);
    },
    removeListener: vi.fn(),
    invoke: vi.fn(),
    send: vi.fn(),
  },
  contextBridge: {
    exposeInMainWorld: (_name: string, api: unknown) => {
      electron.api = api;
    },
  },
}));

function output(paneId: string, data: string): void {
  electron.listeners.get("terminal:data")!({}, { paneId, data });
}

/** Does what TerminalPane does on mount: subscribe, then replay. */
function mount(paneId: string): { text: () => string; unmount: () => void } {
  let text = "";
  const write = (payload: Payload) => {
    if (payload.paneId === paneId) text += payload.data;
  };
  const unmount = electron.api.terminal.onData(write);
  electron.api.terminal.replayBuffer(paneId, write);
  return { text: () => text, unmount };
}

describe("preload terminal buffer", () => {
  beforeAll(async () => {
    await import("../../src/preload/index");
  });

  it("gives a pane that mounts again its earlier output and what arrived while it was off screen", () => {
    output("p1", "startup ");
    const first = mount("p1");
    output("p1", "live ");
    expect(first.text()).toBe("startup live ");

    first.unmount();
    output("p1", "while away");
    expect(mount("p1").text()).toBe("startup live while away");
  });

  it("replays a terminal question only once, so its answer is never typed into the pane later", () => {
    output("p2", "\x1b[c\x1b[>c\x1b[18t\x1b[14thello");
    const first = mount("p2");
    expect(first.text()).toBe("\x1b[c\x1b[>c\x1b[18t\x1b[14thello");
    first.unmount();
    expect(mount("p2").text()).toBe("hello");
  });

  it("drops the oldest output past the limit", () => {
    output("p3", "old");
    output("p3", "x".repeat(500_000));
    expect(mount("p3").text()).toBe("x".repeat(500_000));
  });
});
