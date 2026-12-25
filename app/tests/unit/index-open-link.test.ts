import { describe, expect, it, vi } from "vitest";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-open-link-${Date.now()}`);
const appEvents = new Map<string, (...args: any[]) => void>();
const openExternal = vi.fn(async (_url: string) => {});

vi.mock("os", async () => {
  const actual = await vi.importActual<typeof import("os")>("os");
  return { ...actual, homedir: () => TEST_HOME };
});

vi.mock("electron", () => ({
  app: {
    whenReady: () => Promise.resolve(),
    on: (event: string, cb: (...args: any[]) => void) => appEvents.set(event, cb),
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
  ipcMain: { handle: () => {}, on: () => {}, removeHandler: () => {} },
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
  shell: { openExternal: (url: string) => openExternal(url) },
}));

vi.mock("../../src/main/store", () => ({ getPreference: () => undefined, setPreference: () => {} }));
vi.mock("../../src/main/rpc-server", () => ({
  RpcServer: class {
    register() {}
    start() {}
    stop() {}
  },
}));

await import("../../src/main/index");

describe("a link clicked in a terminal", () => {
  it("opens web addresses in the system browser and nothing in an app window", () => {
    let open: ((details: { url: string }) => { action: string }) | undefined;
    appEvents.get("web-contents-created")?.(
      {},
      {
        setWindowOpenHandler: (handler: typeof open) => {
          open = handler;
        },
      },
    );
    expect(open).toBeDefined();

    const url = "https://github.com/acme/app/pull/12";
    expect(open!({ url })).toEqual({ action: "deny" });
    expect(open!({ url: "file:///etc/hosts" })).toEqual({ action: "deny" });
    expect(openExternal.mock.calls).toEqual([[url]]);
  });
});
