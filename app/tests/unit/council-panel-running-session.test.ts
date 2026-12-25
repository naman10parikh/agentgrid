import { describe, it, expect, afterEach, vi } from "vitest";

// The runner has no DOM, so keep hook state by hand and call the component as a function.
const hooks = vi.hoisted(() => ({ state: [] as unknown[], cursor: 0 }));

vi.mock("react", () => ({
  useState: (initial: unknown) => {
    const i = hooks.cursor++;
    if (!(i in hooks.state)) hooks.state[i] = initial;
    const set = (next: unknown) => {
      hooks.state[i] = typeof next === "function" ? next(hooks.state[i]) : next;
    };
    return [hooks.state[i], set];
  },
  useEffect: () => {},
  useCallback: (fn: unknown) => fn,
}));

vi.mock("lucide-react", () => ({
  Scale: "svg",
  Skull: "svg",
  ClipboardList: "svg",
  Check: "svg",
  X: "svg",
  Minus: "svg",
  Zap: "svg",
  MessageCircle: "svg",
}));

import { CouncilPanel } from "../../src/renderer/src/components/CouncilPanel";
import type { GridLayout } from "../../src/shared/types";

type Node = { type: unknown; props: Record<string, any> };

function nodes(tree: unknown): Node[] {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!tree || typeof tree !== "object") return [];
  const node = tree as Node;
  return [node, ...nodes(node.props?.children)];
}

function text(tree: unknown): string {
  if (Array.isArray(tree)) return tree.map(text).join("");
  if (typeof tree === "string" || typeof tree === "number") return String(tree);
  if (!tree || typeof tree !== "object") return "";
  return text((tree as Node).props?.children);
}

const grid: GridLayout = {
  rows: 1,
  cols: 2,
  panes: [1, 2].map((n) => ({
    id: `p${n}`,
    label: `Agent ${n}`,
    status: "idle" as const,
    agent: "claude" as const,
    cwd: "/tmp",
    row: 0,
    col: n - 1,
    rowSpan: 1,
    colSpan: 1,
  })),
};

function render(): Node[] {
  hooks.cursor = 0;
  return nodes(CouncilPanel({ isOpen: true, onClose: () => {}, grid }));
}

function findButton(label: string): Node | undefined {
  return render().find((n) => n.type === "button" && text(n).includes(label));
}

describe("CouncilPanel running session", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps a way back to a council with no votes after New Council", async () => {
    const start = async (topic: string, participants: string[], mode: string) => ({
      id: "council-1",
      topic,
      participants,
      votes: [],
      status: "deliberating",
      mode,
      startedAt: 1,
    });
    vi.stubGlobal("window", { api: { council: { start } } });

    render()
      .find((n) => n.type === "input")!
      .props.onChange({ target: { value: "Ship it?" } });
    findButton("Agent 1")!.props.onClick();
    findButton("Agent 2")!.props.onClick();
    await findButton("Start Council")!.props.onClick();
    findButton("New Council")!.props.onClick();

    const back = findButton("Ship it?");
    expect(back).toBeDefined();
    back!.props.onClick();
    expect(findButton("approve")).toBeDefined();
  });
});
