import { describe, it, expect, vi, beforeAll, afterEach } from "vitest";

const h = vi.hoisted(() => ({
  handlers: new Map<string, (event: unknown, args: unknown) => unknown>(),
  terminals: new Set<string>(),
}));

vi.mock("os", async () => {
  const actual = await vi.importActual<typeof import("os")>("os");
  return { ...actual, homedir: () => `${actual.tmpdir()}/agentgrid-test-home-replaces` };
});

vi.mock("electron", () => ({
  app: {
    // The IPC handlers are registered first. The rest of the startup needs a real Electron
    whenReady: () => ({
      then: (start: () => void) => {
        try {
          start();
        } catch {
          /* no menu, tray or window here */
        }
      },
    }),
    on: () => {},
  },
  ipcMain: {
    handle: (channel: string, fn: (event: unknown, args: unknown) => unknown) => {
      h.handlers.set(channel, fn);
    },
    on: () => {},
    removeHandler: () => {},
  },
  Menu: {},
}));

vi.mock("../../src/main/terminal-manager", async () => {
  const { EventEmitter } = await vi.importActual<typeof import("events")>("events");
  return {
    TerminalManager: class extends EventEmitter {
      spawn(id: string) {
        h.terminals.add(id);
      }
      kill(id: string) {
        h.terminals.delete(id);
      }
      killAll() {
        h.terminals.clear();
      }
      has(id: string) {
        return h.terminals.has(id);
      }
      isAlive(id: string) {
        return h.terminals.has(id);
      }
      getAll() {
        return [...h.terminals];
      }
      setModel() {}
      write() {}
    },
  };
});
vi.mock("../../src/main/tool-injector", () => ({
  ToolInjector: class {
    buildCommand() {
      return { command: "claude", args: [] };
    }
  },
}));
vi.mock("../../src/main/signal-watcher", () => ({ SignalWatcher: class {} }));
vi.mock("../../src/main/harness-loader", () => ({ HarnessLoader: class {} }));
vi.mock("../../src/main/rpc-server", () => ({ RpcServer: class {} }));
vi.mock("../../src/main/webhook-manager", () => ({ WebhookManager: class {} }));
vi.mock("../../src/main/persona-registry", () => ({ PersonaRegistry: class {} }));
vi.mock("../../src/main/security", () => ({ SecurityScanner: class {} }));
vi.mock("../../src/main/github-integration", () => ({ GitHubIntegration: class {} }));
vi.mock("../../src/main/team-workspace", () => ({ TeamWorkspaceManager: class {} }));
vi.mock("../../src/main/swarm-topology", () => ({}));
vi.mock("../../src/main/store", () => ({}));

type Grid = { panes: Array<{ id: string }> };

function createGrid(rows: number, cols: number): Grid {
  const handler = h.handlers.get("grid:create")!;
  return handler(null, { rows, cols, agent: "claude", cwd: "/tmp" }) as Grid;
}

describe("grid:create over an open grid", () => {
  beforeAll(async () => {
    await import("../../src/main/index");
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("stops the agents of the grid it replaces", () => {
    vi.useFakeTimers();
    createGrid(2, 2);
    vi.advanceTimersByTime(5000);
    expect(h.terminals.size).toBe(4);

    const second = createGrid(1, 1);
    vi.advanceTimersByTime(5000);

    expect([...h.terminals]).toEqual([second.panes[0].id]);
  });
});
