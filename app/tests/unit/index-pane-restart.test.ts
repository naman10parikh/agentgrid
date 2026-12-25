import { describe, it, expect, afterAll, vi } from "vitest";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-pane-restart-${Date.now()}`);
const handlers = new Map<string, (e: unknown, args?: unknown) => unknown>();
const appEvents = new Map<string, () => void>();
const sent: string[] = [];

vi.mock("os", async () => {
  const actual = await vi.importActual<typeof import("os")>("os");
  return { ...actual, homedir: () => TEST_HOME };
});

vi.mock("electron", () => ({
  app: {
    whenReady: () => Promise.resolve(),
    on: (event: string, cb: () => void) => appEvents.set(event, cb),
    getVersion: () => "0.0.0",
    quit: () => {},
  },
  BrowserWindow: class {
    static getAllWindows() {
      return [];
    }
    webContents = {
      send: (channel: string, payload: { data: string }) => {
        if (channel === "terminal:data") sent.push(payload.data);
      },
    };
    loadURL() {}
    loadFile() {}
    show() {}
    on() {}
  },
  dialog: {},
  ipcMain: {
    handle: (channel: string, cb: (e: unknown, args?: unknown) => unknown) =>
      handlers.set(channel, cb),
    on: (channel: string, cb: (e: unknown, args?: unknown) => unknown) => handlers.set(channel, cb),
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

// A run from inside tmux would refuse to attach, and a plain shell starts fast
delete process.env.TMUX;
process.env.SHELL = "/bin/sh";

await import("../../src/main/index");

const invoke = (channel: string, args?: unknown) => handlers.get(channel)!({}, args);

describe("pane restart", () => {
  afterAll(() => appEvents.get("before-quit")?.());

  it("keeps the new terminal alive and sends its output once", async () => {
    await vi.waitFor(() => expect(handlers.has("pane:restart")).toBe(true));
    const grid = invoke("grid:create", {
      rows: 1,
      cols: 1,
      agent: "custom",
      cwd: tmpdir(),
    }) as { panes: Array<{ id: string }> };
    const paneId = grid.panes[0].id;
    const stats = () => invoke("terminal:stats", { paneId }) as { flushCount: number } | null;
    await vi.waitFor(() => expect(stats()).not.toBeNull(), { timeout: 5000 });

    expect(invoke("pane:restart", { paneId })).toBe(true);
    // The old process reports its exit after the new terminal has started
    await new Promise((resolve) => setTimeout(resolve, 1000));
    expect(stats()).not.toBeNull();

    sent.length = 0;
    const flushesBefore = stats()!.flushCount;
    invoke("terminal:input", { paneId, data: "printf 'restart-%s\\n' ok\n" });
    await vi.waitFor(() => expect(sent.join("")).toContain("restart-ok"), { timeout: 5000 });
    expect(sent.length).toBe(stats()!.flushCount - flushesBefore);
  }, 20000);
});
