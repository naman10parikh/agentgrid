import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const setState = vi.fn();

// The tests run without a DOM, so App is called as a function and its effects run at once
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => [initial, (value: unknown) => setState(value)],
  useEffect: (effect: () => void) => {
    effect();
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

const { App } = await import("../../src/renderer/src/App");

function findCommands(node: any): any {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findCommands(child);
      if (found) return found;
    }
    return null;
  }
  if (!node?.props) return null;
  return node.props.commands ?? findCommands(node.props.children);
}

describe("shortcuts shown in the command palette", () => {
  const input = { focus: vi.fn(), select: vi.fn() };
  let onKey: (e: unknown) => void;
  let tree: unknown;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("window", {
      addEventListener: (type: string, handler: (e: unknown) => void) => {
        if (type === "keydown") onKey = handler;
      },
      removeEventListener: () => {},
    });
    vi.stubGlobal("document", {
      querySelector: (selector: string) => (selector === "[data-broadcast-input]" ? input : null),
    });
    tree = App();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const press = (key: string, shiftKey: boolean) =>
    onKey({ key, shiftKey, metaKey: false, ctrlKey: true, preventDefault: vi.fn() });

  it.each(["b", "B"])("Shift+%s focuses the broadcast box", (key) => {
    press(key, true);
    expect(input.focus).toHaveBeenCalledTimes(1);
    expect(input.select).toHaveBeenCalledTimes(1);
  });

  it.each(["c", "C"])("Shift+%s opens the council", (key) => {
    press(key, true);
    expect(setState).toHaveBeenCalledTimes(1);
  });

  it("does not promise a new grid on the key that adds a pane", () => {
    const command = findCommands(tree).find((c: { id: string }) => c.id === "grid-2x3");
    expect(command).toBeDefined();
    expect(command.shortcut).toBeUndefined();
  });
});
