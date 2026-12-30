import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-unseen-agents-${process.pid}-${Date.now()}`);
const handlers = new Map<string, (e: unknown, args?: unknown) => unknown>();
const methods = new Map<string, (params: Record<string, unknown>) => unknown>();
const running = new Set<string>();
const menuRoles: string[] = [];

vi.mock("os", async () => {
  const actual = await vi.importActual<typeof import("os")>("os");
  return { ...actual, homedir: () => TEST_HOME };
});

vi.mock("electron", () => ({
  app: {
    isPackaged: true,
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
  Menu: {
    buildFromTemplate: (template: Array<{ submenu?: Array<{ role?: string }> }>) => {
      for (const menu of template) {
        for (const item of menu.submenu ?? []) if (item.role) menuRoles.push(item.role);
      }
      return {};
    },
    setApplicationMenu: () => {},
  },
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

vi.mock("../../src/main/store", () => ({
  getPreference: () => undefined,
  setPreference: () => {},
  getRecentWorkspaceIds: () => [],
  addRecentWorkspace: () => {},
  getActiveWorkspaceId: () => undefined,
  setActiveWorkspaceId: () => {},
  getWorkspaceSettings: () => ({}),
  setWorkspaceSettings: () => {},
  getCostBudget: () => undefined,
  setCostBudget: () => {},
  addPresetCostEntry: () => {},
  setPaneMemory: () => {},
  getPaneMemory: () => undefined,
}));

vi.mock("../../src/main/rpc-server", () => ({
  RpcServer: class {
    register(name: string, _description: string, handler: (p: Record<string, unknown>) => unknown) {
      methods.set(name, handler);
    }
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
      isAlive(paneId: string) {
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
      write() {}
    },
  };
});

type Grid = { panes: Array<{ id: string }> };

const invoke = (channel: string, args?: unknown) => handlers.get(channel)!({}, args);

async function openGrid(): Promise<Grid> {
  const grid = invoke("grid:create", { rows: 1, cols: 1, agent: "custom", cwd: "/work" }) as Grid;
  await vi.waitFor(() => expect([...running]).toEqual([grid.panes[0].id]));
  return grid;
}

describe("no agent runs on without a pane", () => {
  beforeAll(async () => {
    await import("../../src/main/index");
    await vi.waitFor(() => expect(methods.has("preset.load")).toBe(true));
  });

  afterAll(() => {
    rmSync(TEST_HOME, { recursive: true, force: true });
  });

  it("stops the running agents when it restores the last session", async () => {
    const saved = await openGrid();
    invoke("session:save");
    await openGrid();

    invoke("session:restore");

    expect([...running]).toEqual([saved.panes[0].id]);
  });

  it("refuses to replace an open grid over the socket, so broadcast still reaches its agents", async () => {
    const grid = await openGrid();

    expect(() => methods.get("grid.create")!({ rows: 1, cols: 1 })).toThrow(/running/);
    expect(() => methods.get("preset.load")!({ name: "any" })).toThrow(/running/);

    expect((invoke("grid:get") as Grid).panes[0].id).toBe(grid.panes[0].id);
  });

  it("offers no reload of the window in the installed app", () => {
    expect(menuRoles).toContain("toggleDevTools");
    expect(menuRoles).not.toContain("reload");
    expect(menuRoles).not.toContain("forceReload");
  });
});
