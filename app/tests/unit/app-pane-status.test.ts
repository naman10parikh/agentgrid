import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// The unit tests have no DOM, so App runs as a plain function on a small stand-in for React's state.
// Effects run again when their dependencies change, as in React.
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
  useEffect: (run: () => void | (() => void), deps: unknown[]) => {
    const n = hooks.next++;
    const last = hooks.slots[n];
    if (last && deps.every((d, i) => Object.is(d, last.deps[i]))) return;
    last?.stop?.();
    hooks.slots[n] = { deps, stop: run() };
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
import { StatusBar } from "../../src/renderer/src/components/StatusBar";
import { WelcomeScreen } from "../../src/renderer/src/components/WelcomeScreen";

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

const gridWith = (status: string) => ({
  rows: 1,
  cols: 1,
  panes: [
    {
      id: "p1",
      label: "Agent 1",
      status,
      agent: "claude",
      cwd: "/tmp",
      row: 0,
      col: 0,
      rowSpan: 1,
      colSpan: 1,
    },
  ],
});

describe("pane status in the window", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    hooks.slots = [];
    vi.stubGlobal("window", {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      api: {
        onboarding: { getState: async () => ({ complete: true }) },
        preset: { load: async () => gridWith("idle") },
        grid: { get: async () => gridWith("error") },
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("follows the status the main process holds", async () => {
    const welcome = render();
    await vi.advanceTimersByTimeAsync(0); // onboarding state
    await find(welcome, WelcomeScreen).props.onLoadPreset("any");
    expect(find(render(), StatusBar).props.grid.panes[0].status).toBe("idle");

    await vi.advanceTimersByTimeAsync(2500);
    expect(find(render(), StatusBar).props.grid.panes[0].status).toBe("error");
  });
});
