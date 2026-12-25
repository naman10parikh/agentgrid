import { describe, it, expect, vi, afterAll } from "vitest";
import { rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import { IPC } from "../../src/shared/types";

const TEST_HOME = join(tmpdir(), `agentgrid-quick-restart-${process.pid}-${Date.now()}`);
const handlers = new Map<string, (e: unknown, args?: unknown) => unknown>();
const running = new Set<string>();
const written: string[] = [];

vi.mock("os", async () => {
  const actual = await vi.importActual<typeof import("os")>("os");
  return { ...actual, homedir: () => TEST_HOME };
});

vi.mock("electron", () => ({
  app: {
    whenReady: () => Promise.resolve(),
    on: () => {},
    getVersion: () => "0.0.0",
    quit: () => {},
  },
  BrowserWindow: class {
    static getAllWindows() {
      return [];
    }
    webContents = { send: () => {} };
    loadURL() {}
    loadFile() {}
    show() {}
    on() {}
  },
  dialog: {},
  ipcMain: {
    handle: (channel: string, cb: (e: unknown, args?: unknown) => unknown) =>
      handlers.set(channel, cb),
    on: () => {},
    removeHandler: () => {},
  },
  Menu: { buildFromTemplate: () => ({}), setApplicationMenu: () => {} },
  Notification: class {
    show() {}
  },
  Tray: class {
    setToolTip() {}
    setContextMenu() {}
    on() {}
  },
  nativeImage: { createFromDataURL: () => ({ setTemplateImage: () => {} }) },
  shell: { openExternal: () => Promise.resolve() },
}));

vi.mock("../../src/main/store", () => ({ getPreference: () => undefined, setPreference: () => {} }));

vi.mock("../../src/main/rpc-server", () => ({
  RpcServer: class {
    register() {}
    start() {}
    stop() {}
  },
}));

vi.mock("../../src/main/terminal-manager", async () => {
  const { EventEmitter } = await import("events");
  return {
    TerminalManager: class extends EventEmitter {
      getAll() {
        return [...running];
      }
      has(paneId: string) {
        return running.has(paneId);
      }
      killAll() {
        for (const id of [...running]) this.kill(id);
      }
      kill(paneId: string) {
        // Like the real one: the exit is reported before kill returns
        if (running.delete(paneId)) this.emit("exit", { paneId, exitCode: 1 });
      }
      spawn(paneId: string) {
        running.add(paneId);
      }
      setModel() {}
      isAlive(paneId: string) {
        return running.has(paneId);
      }
      write(_paneId: string, data: string) {
        written.push(data);
      }
    },
  };
});

await import("../../src/main/index");

const invoke = (channel: string, args?: unknown) => handlers.get(channel)!({}, args);

afterAll(() => {
  vi.useRealTimers();
  rmSync(TEST_HOME, { recursive: true, force: true });
});

describe("restart during the launch delay", () => {
  it("types only the newest launch command", async () => {
    await vi.waitFor(() => expect(handlers.has(IPC.PANE_RESTART)).toBe(true));
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

    const grid = invoke(IPC.GRID_CREATE, {
      rows: 1,
      cols: 1,
      agent: "claude",
      cwd: join(TEST_HOME, "work"),
      effort: "high",
    }) as { panes: Array<{ id: string }> };
    const paneId = grid.panes[0].id;
    vi.advanceTimersByTime(500);
    expect(running.has(paneId)).toBe(true);
    expect(written).toEqual([]);

    // Still inside the first terminal's launch delay
    invoke(IPC.PANE_SET_EFFORT, { paneId, effort: "low" });
    invoke(IPC.PANE_RESTART, { paneId });
    vi.advanceTimersByTime(2000);

    expect(written).toEqual(["claude --effort low\n"]);
  });
});
