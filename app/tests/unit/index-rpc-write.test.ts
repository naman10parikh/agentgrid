import { describe, it, expect, vi } from "vitest";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-rpc-write-${Date.now()}`);
const methods = new Map<string, (params: Record<string, unknown>) => unknown>();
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
}));

vi.mock("../../src/main/store", () => ({ getPreference: () => undefined, setPreference: () => {} }));

vi.mock("../../src/main/rpc-server", () => ({
  RpcServer: class {
    register(name: string, _description: string, handler: (p: Record<string, unknown>) => unknown) {
      methods.set(name, handler);
    }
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
    has(paneId: string) {
      return paneId === "live";
    }
    write(paneId: string, data: string) {
      if (this.has(paneId)) written.push(data);
    }
  },
}));

await import("../../src/main/index");

describe("terminal.write over the socket", () => {
  it("fails for a pane with no terminal and still writes to a live one", async () => {
    await vi.waitFor(() => expect(methods.has("terminal.write")).toBe(true));
    const write = methods.get("terminal.write")!;

    expect(() => write({ paneId: "closed", data: "hello" })).toThrow(/closed/);
    expect(write({ paneId: "live", data: "hello" })).toBe(true);
    expect(written).toEqual(["hello"]);
  });

  it("presses Enter after a message, and gives several lines as one paste", async () => {
    await vi.waitFor(() => expect(methods.has("terminal.write")).toBe(true));
    const write = methods.get("terminal.write")!;
    written.length = 0;

    write({ paneId: "live", data: "one line", enter: true });
    await vi.waitFor(() => expect(written).toEqual(["one line", "\r"]));

    write({ paneId: "live", data: "line 1\nline 2", enter: true });
    await vi.waitFor(() =>
      expect(written.slice(2)).toEqual(["\x1b[200~line 1\nline 2\x1b[201~", "\r"]),
    );
  });
});
