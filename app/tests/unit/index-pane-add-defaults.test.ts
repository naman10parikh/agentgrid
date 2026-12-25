import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-pane-add-${process.pid}-${Date.now()}`);
const main = vi.hoisted(() => ({
  handlers: new Map<string, (e: unknown, args?: unknown) => unknown>(),
  typed: [] as Array<{ paneId: string; data: string }>,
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
  getPreference: (key: string) =>
    ({ defaultModel: "sonnet", defaultEffort: "low" })[key as "defaultModel" | "defaultEffort"],
  setPreference: () => {},
}));
vi.mock("../../src/main/rpc-server", () => ({
  RpcServer: class {
    register() {}
    start() {}
    stop() {}
  },
}));
// No real terminal: keep what the app types into it
vi.mock("../../src/main/terminal-manager", async () => {
  const { EventEmitter } = await import("events");
  return {
    TerminalManager: class extends EventEmitter {
      spawn() {}
      kill() {}
      killAll() {}
      setModel() {}
      getAll() {
        return [];
      }
      has() {
        return true;
      }
      isAlive() {
        return true;
      }
      write(paneId: string, data: string) {
        main.typed.push({ paneId, data });
      }
    },
  };
});

await import("../../src/main/index");

const invoke = (channel: string, args?: unknown) => main.handlers.get(channel)!({}, args) as any;
const typedInto = (paneId: string) =>
  main.typed.filter((t) => t.paneId === paneId).map((t) => t.data);

describe("adding a pane", () => {
  beforeAll(async () => {
    await vi.waitFor(() => expect(main.handlers.has("pane:add")).toBe(true));
    // The launch line is typed after a delay: the test moves the clock itself
    vi.useFakeTimers();
    invoke("grid:create", { rows: 1, cols: 1, agent: "custom", cwd: tmpdir() });
  });

  afterAll(() => {
    vi.useRealTimers();
    rmSync(TEST_HOME, { recursive: true, force: true });
  });

  it("starts a split Claude Code pane with the saved default model and effort", () => {
    // A split sends the agent and folder only
    const pane = invoke("pane:add", { agent: "claude", cwd: tmpdir() });
    vi.advanceTimersByTime(2000);

    expect([pane.model, pane.effort]).toEqual(["sonnet", "low"]);
    expect(typedInto(pane.id)).toEqual(["claude --model sonnet --effort low\n"]);
  });

  it("keeps a model and effort sent with the request", () => {
    const pane = invoke("pane:add", {
      agent: "claude",
      cwd: tmpdir(),
      model: "opus",
      effort: "high",
    });
    vi.advanceTimersByTime(2000);

    expect(typedInto(pane.id)).toEqual(["claude --model opus --effort high\n"]);
  });

  it("gives no model to another agent", () => {
    const pane = invoke("pane:add", { agent: "codex", cwd: tmpdir() });
    vi.advanceTimersByTime(2000);

    expect(pane.model).toBeUndefined();
    expect(typedInto(pane.id)).toEqual(["codex\n"]);
  });
});
