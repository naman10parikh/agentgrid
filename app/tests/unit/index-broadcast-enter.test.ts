import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from "vitest";
import { rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-broadcast-enter-${process.pid}-${Date.now()}`);
const handlers = new Map<string, (e: unknown, args?: unknown) => unknown>();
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
  shell: {},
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
      written.push(data);
    }
  },
}));

await import("../../src/main/index");

const invoke = (channel: string, args?: unknown) => handlers.get(channel)!({}, args);

describe("text sent to an agent", () => {
  let paneId: string;

  beforeEach(async () => {
    await vi.waitFor(() => expect(handlers.has("council:start")).toBe(true));
    vi.useFakeTimers();
    const grid = invoke("grid:create", { rows: 1, cols: 1, agent: "custom", cwd: "/work" }) as {
      panes: Array<{ id: string }>;
    };
    paneId = grid.panes[0].id;
    vi.runAllTimers();
    written.length = 0;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(() => {
    rmSync(TEST_HOME, { recursive: true, force: true });
  });

  it("presses Enter after a broadcast, not Ctrl+J, which only adds a line to an agent's prompt", () => {
    invoke("pane:broadcast", { text: "run the tests" });
    vi.runAllTimers();

    expect(written).toEqual(["run the tests", "\r"]);
  });

  it("presses Enter after a council prompt", () => {
    invoke("council:start", { topic: "Ship it?", paneIds: [paneId] });
    vi.runAllTimers();

    expect(written).toHaveLength(2);
    // Its two lines go in as one paste
    expect(written[0]).toContain('\x1b[200~COUNCIL DELIBERATION: "Ship it?"\nRespond');
    expect(written[1]).toBe("\r");
  });

  it("sends a persona as a prompt, not as a slash command Claude Code does not have", () => {
    expect(invoke("persona:setPane", { paneId, personaId: "coder" })).toBe(true);
    vi.runAllTimers();

    expect(written).toHaveLength(2);
    expect(written[0]).toMatch(/^You are now operating as: Coder\. /);
    expect(written[1]).toBe("\r");
  });
});
