import { describe, it, expect, afterAll, vi } from "vitest";
import { rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-agent-change-${process.pid}-${Date.now()}`);

const electron = vi.hoisted(() => ({
  handlers: new Map<string, (e: unknown, args?: unknown) => unknown>(),
  api: null as any,
  typed: [] as string[],
}));

vi.mock("os", async () => {
  const actual = await vi.importActual<typeof import("os")>("os");
  return { ...actual, homedir: () => TEST_HOME };
});

// Both sides of the bridge: the preload's invoke reaches the main process's handlers, with copies as IPC gives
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
      electron.handlers.set(channel, cb),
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
  shell: { openExternal: () => Promise.resolve() },
  contextBridge: {
    exposeInMainWorld: (_name: string, api: unknown) => {
      electron.api = api;
    },
  },
  ipcRenderer: {
    on: () => {},
    send: () => {},
    invoke: async (channel: string, args: unknown) =>
      structuredClone(await electron.handlers.get(channel)!({}, args)),
  },
  webUtils: { getPathForFile: () => "" },
}));

vi.mock("../../src/main/store", () => ({ getPreference: () => undefined, setPreference: () => {} }));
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
      write(_paneId: string, data: string) {
        electron.typed.push(data);
      }
    },
  };
});

// Enough of React to call the pane once as a function, with its settings panel open
vi.mock("react", () => ({
  useState: (initial: unknown) => [initial === false ? true : initial, () => {}],
  useRef: (initial: unknown) => ({ current: initial }),
  useCallback: (fn: unknown) => fn,
  useEffect: () => {},
}));
vi.mock("@xterm/xterm", () => ({ Terminal: class {} }));
vi.mock("@xterm/addon-fit", () => ({ FitAddon: class {} }));
vi.mock("@xterm/addon-search", () => ({ SearchAddon: class {} }));
vi.mock("@xterm/addon-serialize", () => ({ SerializeAddon: class {} }));
vi.mock("@xterm/addon-web-links", () => ({ WebLinksAddon: class {} }));
vi.mock("@xterm/addon-webgl", () => ({ WebglAddon: class {} }));
vi.mock("@xterm/addon-unicode11", () => ({ Unicode11Addon: class {} }));
vi.mock("@xterm/addon-image", () => ({ ImageAddon: class {} }));
vi.mock("../../src/renderer/src/components/PaneSettings", () => ({ PaneSettings: () => null }));
vi.mock("../../src/renderer/src/components/TerminalSearch", () => ({ TerminalSearch: () => null }));

await import("../../src/main/index");
await import("../../src/preload/index");
const { PaneSettings } = await import("../../src/renderer/src/components/PaneSettings");
const { TerminalPane } = await import("../../src/renderer/src/components/TerminalPane");

function find(node: any, type: unknown): any {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = find(child, type);
      if (found) return found;
    }
    return undefined;
  }
  if (!node || typeof node !== "object") return undefined;
  return node.type === type ? node : find(node.props?.children, type);
}

describe("changing a pane's agent in its settings", () => {
  afterAll(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    rmSync(TEST_HOME, { recursive: true, force: true });
  });

  it("starts the picked agent, not the old one again", async () => {
    await vi.waitFor(() => expect(electron.handlers.has("grid:create")).toBe(true));
    // The app types the launch command after a delay for the shell to start
    vi.useFakeTimers();
    vi.stubGlobal("window", { api: electron.api });
    const grid = await electron.api.grid.create(1, 1, "claude", tmpdir(), "opus");
    await vi.advanceTimersByTimeAsync(5000);
    expect(electron.typed).toHaveLength(1);
    expect(electron.typed[0]).toMatch(/^claude /);
    electron.typed.length = 0;

    const onAgentChange = vi.fn();
    const tree = TerminalPane({
      pane: grid.panes[0],
      isFocused: true,
      onFocus: () => {},
      onClose: () => {},
      onRename: () => {},
      onAgentChange,
    });
    find(tree, PaneSettings).props.onChangeAgent("codex");
    await vi.advanceTimersByTimeAsync(5000);

    expect(electron.typed).toEqual(["codex\n"]);
    expect(onAgentChange).toHaveBeenCalledWith("codex");
    const [pane] = (await electron.api.grid.get()).panes;
    expect(pane.agent).toBe("codex");
    expect(pane.model).toBeUndefined();
  });
});
