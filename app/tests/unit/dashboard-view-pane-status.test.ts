import { afterEach, describe, expect, it, vi } from "vitest";

// No DOM here: keep the hook state in slots and call the component as a function
const hooks = vi.hoisted(() => ({
  slots: [] as unknown[],
  next: 0,
  effects: [] as Array<() => void | (() => void)>,
}));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (init: unknown) => {
    const at = hooks.next++;
    if (!(at in hooks.slots)) hooks.slots[at] = typeof init === "function" ? init() : init;
    const set = (value: unknown) => {
      hooks.slots[at] = typeof value === "function" ? value(hooks.slots[at]) : value;
    };
    return [hooks.slots[at], set];
  },
  useEffect: (effect: () => void | (() => void)) => {
    hooks.effects.push(effect);
  },
}));

import { DashboardView } from "../../src/renderer/src/components/DashboardView";

function pane(id: string, status: string) {
  return {
    id,
    label: id,
    status,
    agent: "claude",
    cwd: "/tmp",
    row: 0,
    col: 0,
    rowSpan: 1,
    colSpan: 1,
  };
}

function render(grid: unknown) {
  hooks.next = 0;
  hooks.effects = [];
  return DashboardView({ grid, focusedPaneId: null, onPaneFocus: () => {} } as never);
}

function card(node: any, label: string): any {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = card(child, label);
      if (found) return found;
    }
    return null;
  }
  if (!node?.props) return null;
  if (node.props.label === label) return node.props;
  return card(node.props.children, label);
}

describe("DashboardView pane status", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("counts the panes the main process marked as failed and done", async () => {
    vi.stubGlobal("window", {
      api: {
        grid: {
          get: async () => ({ rows: 1, cols: 2, panes: [pane("a", "error"), pane("b", "done")] }),
        },
        terminal: { getAllStats: async () => ({}) },
      },
    });
    const windowGrid = { rows: 1, cols: 2, panes: [pane("a", "idle"), pane("b", "idle")] };

    render(windowGrid);
    const cleanups = hooks.effects.map((effect) => effect());
    await new Promise((resolve) => setTimeout(resolve, 20));
    for (const cleanup of cleanups) cleanup?.();

    const tree = render(windowGrid);
    expect(card(tree, "Errors").value).toBe("1");
    expect(card(tree, "Errors").sub).toBe("needs attention");
    expect(card(tree, "Progress").value).toBe("1/2");
  });
});
