import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// The unit tests have no DOM, so App runs as a plain function on a small stand-in for React's state.
// An effect runs again when its dependencies change, so the menu handler sees the current grid.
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
  useEffect: (run: () => void, deps: unknown[]) => {
    const n = hooks.next++;
    const last = hooks.slots[n] as unknown[] | undefined;
    if (last && last.every((value, i) => Object.is(value, deps[i]))) return;
    hooks.slots[n] = deps;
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
import { GridView } from "../../src/renderer/src/components/GridView";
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

const pane = (id: string, col: number) => ({
  id,
  label: id,
  status: "idle",
  agent: "claude",
  cwd: "/tmp",
  row: 0,
  col,
  rowSpan: 1,
  colSpan: 1,
});

describe("focus from the application menu while a pane is zoomed", () => {
  let sendCommand: (command: string, index?: number) => void;

  beforeEach(() => {
    hooks.slots = [];
    vi.stubGlobal("setInterval", vi.fn()); // the status poll is not part of this test
    vi.stubGlobal("window", {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      api: {
        menu: {
          onCommand: (callback: typeof sendCommand) => {
            sendCommand = callback;
            return () => {};
          },
        },
        onboarding: { getState: async () => ({ complete: true }) },
        preset: { load: async () => ({ rows: 1, cols: 2, panes: [pane("p1", 0), pane("p2", 1)] }) },
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // With two panes and the first one focused, each of these commands goes to the second
  it.each([
    ["next-pane", undefined],
    ["prev-pane", undefined],
    ["focus-pane", 1],
  ])("%s shows the pane it focuses", async (command, index) => {
    const welcome = render();
    await new Promise((resolve) => setTimeout(resolve, 0)); // onboarding state
    await find(welcome, WelcomeScreen).props.onLoadPreset("any");

    find(render(), GridView).props.onPaneZoom("p1");
    expect(find(render(), GridView).props.zoomedPaneId).toBe("p1");

    sendCommand(command, index);
    const view = find(render(), GridView).props;
    expect(view.focusedPaneId).toBe("p2");
    expect(view.zoomedPaneId).toBe("p2");
  });
});
