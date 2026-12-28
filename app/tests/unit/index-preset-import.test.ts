import { describe, it, expect, vi } from "vitest";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-preset-import-${Date.now()}`);
const handlers = new Map<string, (e: unknown, args?: unknown) => unknown>();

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
    killAll() {}
    getAll() {
      return [];
    }
    spawn() {}
    setModel() {}
    on() {}
    removeListener() {}
  },
}));

await import("../../src/main/index");

type Grid = { panes: Array<{ id: string; label: string; agent: string; cwd: string }> };
const invoke = (channel: string, args?: unknown) => handlers.get(channel)!({}, args);

describe("preset:import", () => {
  it("keeps the panes of an exported preset and leaves the live grid alone", async () => {
    await vi.waitFor(() => expect(handlers.has("preset:import")).toBe(true));
    const live = invoke("grid:create", {
      rows: 1,
      cols: 1,
      agent: "custom",
      cwd: "/live",
    }) as Grid;
    const liveId = live.panes[0].id;

    const pane = { status: "idle", cwd: "/work", row: 0, rowSpan: 1, colSpan: 1 };
    const grid = {
      rows: 1,
      cols: 2,
      panes: [
        { ...pane, id: "a", label: "CEO", agent: "codex", col: 0 },
        { ...pane, id: "b", label: "QA", agent: "claude", col: 1 },
      ],
    };
    expect(invoke("preset:import", { json: JSON.stringify({ name: "team", grid }) })).toBe(true);

    const saved = invoke("preset:info", { name: "team" }) as { grid: Grid };
    expect(saved.grid).toEqual(grid);
    expect((invoke("grid:get") as Grid).panes.map((p) => p.id)).toEqual([liveId]);
  });
});
