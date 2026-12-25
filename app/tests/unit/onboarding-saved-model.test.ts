import { describe, it, expect, vi, afterEach } from "vitest";

// The tests run in node with no DOM, so the hooks are stubbed and the element tree is read directly
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => [initial, () => {}],
  useEffect: () => {},
  useCallback: (fn: unknown) => fn,
}));

import { Onboarding } from "../../src/renderer/src/components/Onboarding";

function findButton(node: any, label: string): any {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findButton(child, label);
      if (found) return found;
    }
    return undefined;
  }
  if (!node || typeof node !== "object") return undefined;
  if (node.type === "button" && node.props.children === label) return node;
  return findButton(node.props?.children, label);
}

describe("skipping onboarding", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps the default model that was already chosen in Settings", async () => {
    const stored: Record<string, unknown> = { defaultModel: "sonnet" };
    const complete = vi.fn(async () => ({ success: true }));
    vi.stubGlobal("window", {
      api: {
        settings: {
          get: async (key: string) => stored[key],
          set: async (key: string, value: unknown) => {
            stored[key] = value;
          },
        },
        onboarding: { complete },
      },
    });
    const onComplete = vi.fn();

    await findButton(Onboarding({ onComplete }), "Skip setup").props.onClick();

    expect(complete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(stored.defaultModel).toBe("sonnet");
  });
});
