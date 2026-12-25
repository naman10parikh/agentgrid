import { describe, it, expect, afterEach, vi } from "vitest";

// The runner has no DOM, so keep hook state by hand and call the component as a function.
const hooks = vi.hoisted(() => ({
  state: [] as unknown[],
  cursor: 0,
  effects: [] as Array<() => unknown>,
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
  useEffect: (run: () => unknown) => {
    hooks.effects.push(run);
  },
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
import type { CouncilPosition, CouncilSession } from "../../src/shared/types";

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

function findButton(label: string): Node | undefined {
  hooks.cursor = 0;
  return nodes(CouncilPanel({ isOpen: true, onClose: () => {}, grid: null })).find(
    (n) => n.type === "button" && text(n).includes(label),
  );
}

function council(decision: string, positions: CouncilPosition[]): CouncilSession {
  return {
    id: "council-1",
    topic: "Ship it?",
    participants: positions.map((_, i) => `p${i}`),
    votes: positions.map((position, i) => ({
      paneId: `p${i}`,
      label: `p${i}`,
      position,
      reasoning: "Because",
      timestamp: 1,
    })),
    status: "decided",
    decision,
    mode: "parallel",
    startedAt: 1,
  };
}

describe("CouncilPanel devil's advocate on a split council", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is offered only when there is a majority to argue against", () => {
    let push: (session: unknown) => void = () => {};
    vi.stubGlobal("window", {
      api: {
        council: {
          onUpdated: (cb: typeof push) => {
            push = cb;
            return () => {};
          },
          list: async () => [],
          history: async () => [],
        },
      },
    });

    findButton("Active");
    for (const run of hooks.effects.splice(0)) run();

    push(council("SPLIT (1 approve, 1 reject, 0 modify/abstain)", ["approve", "reject"]));
    expect(findButton("Summary")).toBeDefined();
    expect(findButton("Devil's Advocate")).toBeUndefined();

    push(council("APPROVED (2/3)", ["approve", "approve", "reject"]));
    expect(findButton("Devil's Advocate")).toBeDefined();
  });
});
