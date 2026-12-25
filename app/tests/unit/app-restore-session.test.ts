import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// The unit tests have no DOM, so App runs as a plain function on a small stand-in for React's state.
const hooks = vi.hoisted(() => ({ slots: [] as any[], next: 0 }));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => {
    const n = hooks.next++;
    if (!(n in hooks.slots)) hooks.slots[n] = initial;
    const set = (value: any) => {
      hooks.slots[n] = typeof value === "function" ? value(hooks.slots[n]) : value;
    };
    return [hooks.slots[n], set];
  },
  useEffect: (run: () => void) => {
    const n = hooks.next++;
    if (n in hooks.slots) return;
    hooks.slots[n] = true;
    run();
  },
  useCallback: (fn: unknown) => fn,
  useMemo: (make: () => unknown) => make(),
}));

vi.mock("../../src/renderer/src/components/ErrorBoundary", () => ({ ErrorBoundary: () => null }));
vi.mock("../../src/renderer/src/components/GridView", () => ({ GridView: () => null }));
vi.mock("../../src/renderer/src/components/ControlBar", () => ({ ControlBar: () => null }));
vi.mock("../../src/renderer/src/components/StatusBar", () => ({ StatusBar: () => null }));
vi.mock("../../src/renderer/src/components/TabBar", () => ({ TabBar: () => null }));
vi.mock("../../src/renderer/src/components/WelcomeScreen", () => ({ WelcomeScreen: () => null }));
vi.mock("../../src/renderer/src/components/CommandPalette", () => ({ CommandPalette: () => null }));
vi.mock("../../src/renderer/src/components/Sidebar", () => ({ Sidebar: () => null }));
vi.mock("../../src/renderer/src/components/Settings", () => ({
  Settings: () => null,
  loadSettings: async () => ({}),
}));
vi.mock("../../src/renderer/src/components/AgentGraph", () => ({ AgentGraph: () => null }));
vi.mock("../../src/renderer/src/components/AgentTimeline", () => ({ AgentTimeline: () => null }));
vi.mock("../../src/renderer/src/components/GraphExport", () => ({ GraphExport: () => null }));
vi.mock("../../src/renderer/src/components/DashboardView", () => ({ DashboardView: () => null }));
vi.mock("../../src/renderer/src/components/CouncilPanel", () => ({ CouncilPanel: () => null }));
vi.mock("../../src/renderer/src/components/Onboarding", () => ({ Onboarding: () => null }));

import { App } from "../../src/renderer/src/App";
import { CommandPalette } from "../../src/renderer/src/components/CommandPalette";
import { GridView } from "../../src/renderer/src/components/GridView";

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

function render(): any {
  hooks.next = 0;
  return App();
}

const restoreCommand = (tree: any) =>
  find(tree, CommandPalette).props.commands.find((c: { id: string }) => c.id === "restore");

const saved = {
  rows: 1,
  cols: 1,
  panes: [
    {
      id: "saved-1",
      label: "Agent 1",
      status: "idle",
      agent: "claude",
      cwd: "/tmp",
      row: 0,
      col: 0,
      rowSpan: 1,
      colSpan: 1,
    },
  ],
};

describe("Restore Session command", () => {
  const restoreSession = vi.fn(async () => saved);

  beforeEach(() => {
    hooks.slots = [];
    restoreSession.mockClear();
    vi.stubGlobal("window", {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      api: {
        onboarding: { getState: async () => ({ complete: true }) },
        session: { restore: restoreSession },
        grid: { restore: async () => saved },
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("starts the saved panes, shows them, and is not offered while a grid is open", async () => {
    const welcome = render();
    await new Promise((resolve) => setTimeout(resolve, 0)); // onboarding state
    await restoreCommand(welcome).action();

    expect(restoreSession).toHaveBeenCalledTimes(1);
    const open = render();
    expect(find(open, GridView)?.props.grid).toEqual(saved);
    expect(find(open, GridView)?.props.focusedPaneId).toBe("saved-1");
    expect(restoreCommand(open)).toBeUndefined();
  });

  it("splits a pane into a free cell without moving the open panes", async () => {
    const pane = (id: string, col: number) => ({ ...saved.panes[0], id, col });
    restoreSession.mockResolvedValueOnce({ rows: 1, cols: 3, panes: [pane("a", 1), pane("b", 2)] });
    (window as any).api.pane = { add: async () => pane("new", 0) };
    const welcome = render();
    await new Promise((resolve) => setTimeout(resolve, 0)); // onboarding state
    await restoreCommand(welcome).action();

    await find(render(), GridView).props.onPaneSplit("b", "vertical");

    const panes = find(render(), GridView).props.grid.panes;
    expect(panes.map((p: any) => [p.id, p.row, p.col])).toEqual([
      ["a", 0, 1],
      ["b", 0, 2],
      ["new", 0, 0],
    ]);
  });
});
