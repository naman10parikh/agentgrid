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
import type { CouncilSession } from "../../src/shared/types";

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

const decided: CouncilSession = {
  id: "council-1",
  topic: "Ship it?",
  participants: ["p1", "p2", "p3"],
  votes: ["p1", "p2", "p3"].map((paneId) => ({
    paneId,
    label: paneId,
    position: "approve" as const,
    reasoning: "Fine",
    timestamp: 1,
  })),
  status: "decided",
  decision: "APPROVED (3/3)",
  mode: "parallel",
  startedAt: 1,
};

describe("CouncilPanel devil's advocate", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("retires the button once an advocate is chosen", async () => {
    let push: (session: unknown) => void = () => {};
    const devilsAdvocate = vi.fn(async () => ({ paneId: "p1", label: "p1", position: "reject" }));
    vi.stubGlobal("window", {
      api: {
        council: {
          onUpdated: (cb: typeof push) => {
            push = cb;
            return () => {};
          },
          list: async () => [],
          history: async () => [],
          devilsAdvocate,
        },
      },
    });

    findButton("Active");
    for (const run of hooks.effects.splice(0)) run();
    await new Promise((resolve) => setTimeout(resolve, 0));
    push(decided);

    await findButton("Devil's Advocate")!.props.onClick();
    expect(devilsAdvocate).toHaveBeenCalledWith("council-1");
    expect(findButton("Devil's Advocate")).toBeUndefined();
  });
});
