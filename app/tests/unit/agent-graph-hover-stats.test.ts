import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// The runner has no DOM, so keep hook state by hand and call the component as a function.
const hooks = vi.hoisted(() => ({
  state: [] as any[],
  next: 0,
  effects: [] as Array<() => void | (() => void)>,
}));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => {
    const n = hooks.next++;
    if (!(n in hooks.state)) hooks.state[n] = initial;
    return [hooks.state[n], (value: unknown) => (hooks.state[n] = value)];
  },
  useRef: (initial: unknown) => ({ current: initial }),
  useMemo: (make: () => unknown) => make(),
  useEffect: (run: () => void | (() => void)) => {
    hooks.effects.push(run);
  },
}));

import { AgentGraph } from "../../src/renderer/src/components/AgentGraph";
import type { GridLayout } from "../../src/shared/types";

function text(tree: any): string {
  if (Array.isArray(tree)) return tree.map(text).join("");
  if (typeof tree === "string" || typeof tree === "number") return String(tree);
  return tree && typeof tree === "object" ? text(tree.props?.children) : "";
}

const pane = {
  id: "p1",
  label: "Agent 1",
  status: "idle",
  agent: "claude",
  cwd: "/tmp",
  row: 0,
  col: 0,
  rowSpan: 1,
  colSpan: 1,
};
const grid = { rows: 1, cols: 1, panes: [pane] } as GridLayout;

function render(): string {
  hooks.next = 0;
  hooks.effects = [];
  return text(AgentGraph({ grid }));
}

/** The box's text once the reads for the hovered pane are back */
async function hover(stat: unknown, cost: unknown): Promise<string> {
  vi.stubGlobal("window", {
    api: { terminal: { getStats: async () => stat }, cost: { getPane: async () => cost } },
  });
  render();
  // The first state is the tooltip, which a mouseenter on the node sets
  hooks.state[0] = {
    x: 0,
    y: 0,
    node: { ...pane, radius: 16, color: "#6b7280", tokens: 0, latency: 0 },
  };
  render();
  // The effect that reads the stats is the last one; the first draws the graph
  const cleanup = hooks.effects[hooks.effects.length - 1]();
  await new Promise((resolve) => setTimeout(resolve, 0));
  const box = render();
  cleanup?.();
  return box;
}

describe("AgentGraph hover box", () => {
  beforeEach(() => {
    hooks.state = [];
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the pane's real tokens and last activity", async () => {
    const box = await hover(
      { lastDataAt: Date.now() - 5 * 60_000 },
      { tokens: 640, costUsd: 0.01 },
    );
    expect(box).toContain("Tokens: 640");
    expect(box).toContain("Last active: 5m ago");
  });

  it("says unknown for a pane whose terminal has exited", async () => {
    const box = await hover(null, null);
    expect(box).toContain("Tokens: unknown");
    expect(box).toContain("Last active: unknown");
  });
});
