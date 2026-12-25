import { describe, it, expect, afterAll, vi } from "vitest";
import { rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-security-config-${process.pid}-${Date.now()}`);
const main = vi.hoisted(() => ({
  handlers: new Map<string, (e: unknown, args?: unknown) => unknown>(),
  // What electron-store has on disk: it outlives a restart
  disk: {} as Record<string, string>,
}));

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
  shell: {},
  ipcMain: {
    handle: (channel: string, cb: (e: unknown, args?: unknown) => unknown) =>
      main.handlers.set(channel, cb),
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

vi.mock("../../src/main/store", () => ({
  getPreference: (key: string) => (key in main.disk ? JSON.parse(main.disk[key]) : undefined),
  setPreference: (key: string, value: unknown) => {
    main.disk[key] = JSON.stringify(value);
  },
}));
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
    on() {}
    removeListener() {}
  },
}));

async function startApp() {
  vi.resetModules();
  main.handlers.clear();
  await import("../../src/main/index");
  await vi.waitFor(() => expect(main.handlers.has("security:getConfig")).toBe(true));
}

const invoke = (channel: string, args?: unknown) => main.handlers.get(channel)!({}, args) as any;

describe("the security switches", () => {
  afterAll(() => {
    rmSync(TEST_HOME, { recursive: true, force: true });
  });

  it("keep their state after a restart", async () => {
    await startApp();
    const before = invoke("security:getConfig");
    expect(before.autoRedact).toBe(false);
    invoke("security:setConfig", { ...before, autoRedact: true });

    await startApp();
    expect(invoke("security:getConfig")).toEqual({ ...before, autoRedact: true });
  });
});
