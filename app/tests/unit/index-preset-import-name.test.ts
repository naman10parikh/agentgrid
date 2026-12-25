import { describe, it, expect, vi } from "vitest";
import { mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-preset-name-${Date.now()}`);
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
    spawn() {}
    setModel() {}
    on() {}
    removeListener() {}
  },
}));

await import("../../src/main/index");

const importPreset = (name: string) =>
  handlers.get("preset:import")!({}, { json: JSON.stringify({ name, panes: [] }) });

describe("preset:import name", () => {
  it("refuses a name that points outside the presets folder", async () => {
    await vi.waitFor(() => expect(handlers.has("preset:import")).toBe(true));
    const settings = join(TEST_HOME, ".claude", "settings.json");
    mkdirSync(join(TEST_HOME, ".claude"), { recursive: true });
    writeFileSync(settings, "original");

    expect(importPreset("../../.claude/settings")).toBe(false);
    expect(readFileSync(settings, "utf-8")).toBe("original");
    expect(importPreset("my team")).toBe(true);
  });
});
