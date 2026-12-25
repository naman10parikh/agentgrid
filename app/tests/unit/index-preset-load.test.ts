import { describe, it, expect, beforeEach, vi } from "vitest";
import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-preset-load-${Date.now()}`);
const handlers = new Map<string, (e: unknown, args?: unknown) => unknown>();
const killAll = vi.fn();
const exitListeners: Array<(payload: { paneId: string; exitCode: number }) => void> = [];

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
}));

vi.mock("../../src/main/store", () => ({ getPreference: () => undefined, setPreference: () => {} }));

vi.mock("../../src/main/rpc-server", () => ({
  RpcServer: class {
    register() {}
    start() {}
    stop() {}
  },
}));

vi.mock("../../src/main/terminal-manager", () => ({
  TerminalManager: class {
    killAll() {
      killAll();
    }
    spawn() {}
    setModel() {}
    on(event: string, cb: (payload: { paneId: string; exitCode: number }) => void) {
      if (event === "exit") exitListeners.push(cb);
    }
    removeListener() {}
  },
}));

await import("../../src/main/index");

const PRESETS_DIR = join(TEST_HOME, ".agentgrid", "presets");
const load = (name: string) => handlers.get("preset:load")!({}, { name });

describe("preset:load", () => {
  beforeEach(async () => {
    await vi.waitFor(() => expect(handlers.has("preset:load")).toBe(true));
    mkdirSync(PRESETS_DIR, { recursive: true });
    killAll.mockClear();
  });

  it("keeps the running agents when the preset cannot be loaded", () => {
    writeFileSync(join(PRESETS_DIR, "broken.json"), "{ not json");
    expect(() => load("broken")).toThrow();
    expect(load("no-such-preset")).toBeNull();
    expect(killAll).not.toHaveBeenCalled();
  });

  it("still replaces the running agents when the preset loads", () => {
    writeFileSync(
      join(PRESETS_DIR, "good.json"),
      JSON.stringify({ panes: [{ name: "CEO", agent: "custom" }] }),
    );
    expect(load("good")).not.toBeNull();
    expect(killAll).toHaveBeenCalledTimes(1);
  });

  it("does not show an error on panes that keep their id when the live preset is loaded again", () => {
    const pane = { id: "p1", label: "CEO", agent: "custom", cwd: "/work", status: "idle" };
    writeFileSync(
      join(PRESETS_DIR, "live.json"),
      JSON.stringify({ name: "live", grid: { rows: 1, cols: 1, panes: [pane] } }),
    );
    load("live");
    // The real kill reports each exit before it returns
    killAll.mockImplementationOnce(() => {
      for (const cb of exitListeners) cb({ paneId: "p1", exitCode: 1 });
    });
    const grid = load("live") as { panes: Array<{ status: string }> };
    expect(killAll).toHaveBeenCalledTimes(2);
    expect(grid.panes[0].status).toBe("idle");
  });
});
