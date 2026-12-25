import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { existsSync, mkdtempSync, rmSync } from "fs";
import { homedir, tmpdir } from "os";
import { join } from "path";

type ToolResult = { content: Array<{ text: string }> };
type ToolHandler = (args: Record<string, unknown>) => Promise<ToolResult>;

const h = vi.hoisted(() => {
  // Stands in for any Electron class or object: every call and property gives another stub
  const stub = (): any =>
    new Proxy(function () {}, {
      get: (_t, key) => (key === "then" ? undefined : stub()),
      apply: () => stub(),
      construct: () => stub(),
    });
  return {
    stub,
    tools: new Map<string, unknown>(),
    appEvents: new Map<string, () => void>(),
  };
});

vi.mock("electron", () => ({
  app: {
    whenReady: () => Promise.resolve(),
    on: (event: string, cb: () => void) => h.appEvents.set(event, cb),
  },
  BrowserWindow: h.stub(),
  dialog: h.stub(),
  ipcMain: h.stub(),
  Menu: h.stub(),
  Notification: h.stub(),
  Tray: h.stub(),
  nativeImage: h.stub(),
  shell: h.stub(),
}));

vi.mock("../../src/main/store", () => ({
  getPreference: () => undefined,
  setPreference: () => {},
  getRecentWorkspaceIds: () => [],
  addRecentWorkspace: () => {},
  getActiveWorkspaceId: () => null,
  setActiveWorkspaceId: () => {},
  getWorkspaceSettings: () => ({}),
  setWorkspaceSettings: () => {},
  getCostBudget: () => 0,
  setCostBudget: () => {},
  addPresetCostEntry: () => {},
  setPaneMemory: () => {},
  getPaneMemory: () => ({}),
}));

// One live pane, p1, with three lines of output: no tmux and no node-pty needed
vi.mock("../../src/main/terminal-manager", () => ({
  TerminalManager: class {
    on() {
      return this;
    }
    has(id: string) {
      return id === "p1";
    }
    getStats(id: string) {
      return id === "p1" ? { byteCount: 13, uptime: 1, latency: null } : null;
    }
    getRecentLines(id: string, count = 200) {
      return id === "p1" ? ["one", "two", "three"].slice(-count) : [];
    }
    getAll() {
      return [];
    }
    killAll() {}
  },
}));

vi.mock("@modelcontextprotocol/sdk/server/mcp.js", () => ({
  McpServer: class {
    tool(...args: unknown[]) {
      h.tools.set(args[0] as string, args[args.length - 1]);
    }
    async connect() {}
  },
}));
vi.mock("@modelcontextprotocol/sdk/server/stdio.js", () => ({ StdioServerTransport: class {} }));

describe("pane_read against the app's own RPC methods", () => {
  const realHome = process.env.HOME;
  const crashListeners = process.listeners("uncaughtException");
  let home: string;

  beforeAll(async () => {
    home = mkdtempSync(join(tmpdir(), "ag-"));
    process.env.HOME = home;
    expect(homedir()).toBe(home); // never touch the real ~/.agentgrid
    await import("../../src/main/index");
    // The app writes this file once its socket listens
    await vi.waitFor(
      () => expect(existsSync(join(home, ".agentgrid", "socket-path"))).toBe(true),
      { timeout: 15000 },
    );
    await import("../../src/main/mcp-server");
  }, 30000);

  afterAll(() => {
    h.appEvents.get("before-quit")?.();
    for (const listener of process.listeners("uncaughtException")) {
      if (!crashListeners.includes(listener)) {
        process.removeListener("uncaughtException", listener);
      }
    }
    if (realHome === undefined) delete process.env.HOME;
    else process.env.HOME = realHome;
    rmSync(home, { recursive: true, force: true });
  });

  it("returns the last lines of the pane", async () => {
    const paneRead = h.tools.get("pane_read") as ToolHandler;
    const result = await paneRead({ paneId: "p1", lines: 2 });
    expect(result.content[0].text).toBe("two\nthree");
  });

  it("fails for a pane with no terminal", async () => {
    const paneRead = h.tools.get("pane_read") as ToolHandler;
    await expect(paneRead({ paneId: "gone", lines: 2 })).rejects.toThrow(/No running terminal/);
  });
});
