import { describe, it, expect, afterEach, vi } from "vitest";

// The runner has no DOM, so keep hook state by hand and call the component as a function.
const hooks = vi.hoisted(() => ({
  state: [] as unknown[],
  cursor: 0,
  effects: [] as Array<() => void | (() => void)>,
}));

vi.mock("react", () => ({
  useState: (initial: unknown) => {
    const i = hooks.cursor++;
    if (!(i in hooks.state)) hooks.state[i] = initial;
    const set = (next: unknown) => {
      hooks.state[i] = typeof next === "function" ? next(hooks.state[i]) : next;
    };
    return [hooks.state[i], set];
  },
  useEffect: (run: () => void | (() => void)) => {
    hooks.effects.push(run);
  },
  useCallback: (fn: unknown) => fn,
}));

import { DashboardView } from "../../src/renderer/src/components/DashboardView";
import type { GridLayout } from "../../src/shared/types";

type Node = { type: unknown; props: Record<string, any> };

function nodes(tree: unknown): Node[] {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!tree || typeof tree !== "object") return [];
  const node = tree as Node;
  return [node, ...nodes(node.props?.children)];
}

const grid: GridLayout = {
  rows: 1,
  cols: 1,
  panes: [
    {
      id: "p1",
      label: "Agent 1",
      status: "working",
      agent: "claude",
      cwd: "/tmp",
      row: 0,
      col: 0,
      rowSpan: 1,
      colSpan: 1,
    },
  ],
};

function render(): Node[] {
  hooks.cursor = 0;
  return nodes(DashboardView({ grid, focusedPaneId: null, onPaneFocus: () => {} }));
}

describe("DashboardView live stats", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the tokens and cost of a live pane", async () => {
    const now = Date.now();
    vi.stubGlobal("window", {
      api: {
        terminal: {
          // The shape TerminalManager.getStats returns
          getAllStats: async () => ({
            p1: {
              byteCount: 4000,
              lastDataAt: now,
              uptime: 60_000,
              latency: null,
              flushRate: 1,
              flushCount: 60,
            },
          }),
        },
        cost: {
          getPane: async () => ({ tokens: 500_000, costUsd: 6, model: "opus", wordCount: 384_615 }),
        },
      },
    });

    render();
    const cleanups = hooks.effects.splice(0).map((run) => run());
    await new Promise((resolve) => setTimeout(resolve, 0));
    for (const cleanup of cleanups) cleanup?.();

    const tree = render();
    const card = (label: string) => tree.find((n) => n.props.label === label)?.props.value;
    expect(card("Total Cost")).toBe("$6.00");
    expect(card("Total Tokens")).toBe("500.0K");

    const stats = tree.find((n) => n.props.pane?.id === "p1")?.props.stats;
    expect(stats.lastActivityAt).toBe(now);
    expect(stats.startedAt).toBeGreaterThan(0);
  });
});
