import { describe, it, expect, afterAll, vi } from "vitest";
import { rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-broadcast-scan-${process.pid}-${Date.now()}`);
const main = vi.hoisted(() => ({
  handlers: new Map<string, (e: unknown, args?: unknown) => unknown>(),
  methods: new Map<string, (params: Record<string, unknown>) => unknown>(),
  written: [] as string[],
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

vi.mock("../../src/main/store", () => ({ getPreference: () => undefined, setPreference: () => {} }));
vi.mock("../../src/main/rpc-server", () => ({
  RpcServer: class {
    register(name: string, _description: string, handler: (p: Record<string, unknown>) => unknown) {
      main.methods.set(name, handler);
    }
    start() {}
    stop() {}
  },
}));
vi.mock("../../src/main/terminal-manager", () => ({
  TerminalManager: class {
    getAll() {
      return [];
    }
    kill() {}
    killAll() {}
    spawn() {}
    setModel() {}
    on() {}
    removeListener() {}
    has() {
      return true;
    }
    write(_paneId: string, data: string) {
      main.written.push(data);
    }
  },
}));

await import("../../src/main/index");

const invoke = (channel: string, args?: unknown) => main.handlers.get(channel)!({}, args) as any;

describe("a broadcast", () => {
  afterAll(() => {
    vi.useRealTimers();
    rmSync(TEST_HOME, { recursive: true, force: true });
  });

  it("goes through the security scanner, which counts, logs and redacts a key", async () => {
    await vi.waitFor(() => expect(main.methods.has("pane.broadcast")).toBe(true));
    vi.useFakeTimers();
    const grid = invoke("grid:create", { rows: 1, cols: 1, agent: "custom", cwd: "/work" });
    vi.runAllTimers();
    main.written.length = 0;
    invoke("security:setConfig", { autoRedact: true });

    const text = `use sk-${"a".repeat(24)}`; // Not a real key
    invoke("pane:broadcast", { text });
    invoke("pane:broadcastSubset", { paneIds: [grid.panes[0].id], text });
    main.methods.get("pane.broadcast")!({ text });
    vi.runAllTimers();

    expect(main.written.filter((data) => data !== "\r")).toEqual([
      "use [OPENAI_KEY]",
      "use [OPENAI_KEY]",
      "use [OPENAI_KEY]",
    ]);
    expect(invoke("security:getStats").byCategory["credential-leak"]).toBe(3);
    expect(invoke("security:getLog")).toHaveLength(3);
  });
});
