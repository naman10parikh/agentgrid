import { describe, it, expect, vi } from "vitest";
import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-spawn-error-${Date.now()}`);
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

// A terminal manager on a computer without tmux: every spawn reports an error, as the real one does
vi.mock("../../src/main/terminal-manager", async () => {
  const { EventEmitter } = await import("events");
  return {
    TerminalManager: class extends EventEmitter {
      killAll() {}
      spawn(paneId: string) {
        this.emit("error", { paneId, error: "Failed to spawn terminal: tmux not found" });
      }
      setModel() {}
    },
  };
});

await import("../../src/main/index");

const invoke = (channel: string, args?: unknown) => handlers.get(channel)!({}, args);

describe("a terminal that cannot start", () => {
  it("marks every pane as failed and says why, instead of throwing", async () => {
    await vi.waitFor(() => expect(handlers.has("preset:load")).toBe(true));
    const presetsDir = join(TEST_HOME, ".agentgrid", "presets");
    mkdirSync(presetsDir, { recursive: true });
    writeFileSync(
      join(presetsDir, "team.json"),
      JSON.stringify({
        panes: [
          { name: "CEO", agent: "custom" },
          { name: "QA", agent: "custom" },
        ],
      }),
    );

    const grid = invoke("preset:load", { name: "team" }) as { panes: Array<{ status: string }> };

    expect(grid.panes.map((p) => p.status)).toEqual(["error", "error"]);
    const messages = (invoke("ceo:log:get") as Array<{ message: string }>).map((e) => e.message);
    expect(messages).toContain("Failed to spawn terminal: tmux not found");
  });
});
