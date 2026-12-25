import { describe, it, expect, vi, beforeEach } from "vitest";

// The tests run in node with no DOM, so the hooks are stubbed and the element tree is read directly.
// Settings opens on its "general" section; the stub opens it on "cost" instead.
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => [initial === "general" ? "cost" : initial, () => {}],
  useEffect: () => {},
  useCallback: (fn: unknown) => fn,
  useRef: (initial: unknown) => ({ current: initial }),
}));

const set = vi.fn(async (_key: string, _value: unknown) => {});
vi.stubGlobal("window", { api: { settings: { set } } });

function find(node: any, match: (el: any) => boolean): any {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = find(child, match);
      if (found) return found;
    }
    return null;
  }
  if (!node || typeof node !== "object") return null;
  if (match(node)) return node;
  if (typeof node.type === "function") return find(node.type(node.props), match);
  return find(node.props?.children, match);
}

async function budgetInput() {
  const { Settings } = await import("../../src/renderer/src/components/Settings");
  return find(Settings({ isOpen: true, onClose: () => {} }), (el) => el.props?.type === "number");
}

describe("Settings budget box", () => {
  beforeEach(() => {
    set.mockClear();
  });

  it("saves nothing while the box is empty, zero or over its limit", async () => {
    const input = await budgetInput();
    for (const value of ["", "0", "-3", "5000"]) input.props.onChange({ target: { value } });
    expect(set).not.toHaveBeenCalled();
  });

  it("saves a budget inside the limits as typed", async () => {
    const input = await budgetInput();
    input.props.onChange({ target: { value: "0.5" } });
    input.props.onChange({ target: { value: "20" } });
    expect(set.mock.calls).toEqual([
      ["costBudgetUsd", 0.5],
      ["costBudgetUsd", 20],
    ]);
  });
});
