import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

const pane = {
  id: "a",
  label: "a",
  status: "idle",
  agent: "claude",
  cwd: "/tmp",
  row: 0,
  col: 0,
  rowSpan: 1,
  colSpan: 1,
};
const windowGrid = { rows: 1, cols: 1, panes: [pane] };
const metrics = {
  bytesReceived: 400_000,
  startedAt: 1,
  lastActivityAt: 2,
  estimatedTokens: 100_000,
  estimatedCostUsd: 1.5,
};

function render() {
  hooks.next = 0;
  hooks.effects = [];
  return DashboardView({ grid: windowGrid, focusedPaneId: null, onPaneFocus: () => {} } as never);
}

async function poll() {
  render();
  const cleanups = hooks.effects.map((effect) => effect());
  await new Promise((resolve) => setTimeout(resolve, 20));
  for (const cleanup of cleanups) cleanup?.();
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

describe("DashboardView cost of an exited pane", () => {
  let running: boolean;

  beforeEach(() => {
    hooks.slots = [];
    vi.stubGlobal("window", {
      api: {
        grid: { get: async () => ({ rows: 1, cols: 1, panes: [{ ...pane, metrics }] }) },
        terminal: {
          getAllStats: async () =>
            running ? { a: { byteCount: 4000, lastDataAt: Date.now(), uptime: 5000 } } : {},
        },
        cost: { getPane: async () => (running ? { tokens: 1000, costUsd: 2 } : null) },
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps the last cost when the terminal exits while the dashboard is open", async () => {
    running = true;
    await poll();
    expect(card(render(), "Total Cost").value).toBe("$2.00");

    running = false;
    await poll();
    expect(card(render(), "Total Cost").value).toBe("$2.00");
    expect(card(render(), "Total Tokens").value).toBe("1.0K");
  });

  it("uses the main process's metrics when the terminal exited before the dashboard opened", async () => {
    running = false;
    await poll();
    expect(card(render(), "Total Cost").value).toBe("$1.50");
    expect(card(render(), "Total Tokens").value).toBe("100.0K");
  });
});
