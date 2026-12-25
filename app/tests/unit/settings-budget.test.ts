import { describe, it, expect, vi, beforeEach } from "vitest";

// The tests run in node with no DOM, so the hooks are stubbed and the element tree is read directly.
// Settings opens on its "general" section; the stub opens it on "cost" instead.
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => [initial === "general" ? "cost" : initial, () => {}],
  useEffect: (effect: () => unknown) => void effects.push(effect),
  useCallback: (fn: unknown) => fn,
  useRef: (initial: unknown) => ({ current: initial }),
}));

const effects: Array<() => unknown> = [];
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
    for (const value of ["", "0", "-3", "5000"]) {
      input.props.onChange({ target: { value } });
      input.props.onBlur();
    }
    expect(set).not.toHaveBeenCalled();
  });

  it("saves the whole number once the box is left, never its first digits", async () => {
    const input = await budgetInput();
    for (const value of ["5", "50", "500", "5000"]) input.props.onChange({ target: { value } });
    input.props.onBlur();
    expect(set).not.toHaveBeenCalled();

    for (const value of ["2", "20"]) input.props.onChange({ target: { value } });
    input.props.onBlur();
    expect(set.mock.calls).toEqual([["costBudgetUsd", 20]]);
  });

  it("saves on Enter, and when a key closes Settings with no blur", async () => {
    const input = await budgetInput();
    input.props.onChange({ target: { value: "0.5" } });
    input.props.onKeyDown({ key: "Enter" });
    expect(set.mock.calls).toEqual([["costBudgetUsd", 0.5]]);

    input.props.onChange({ target: { value: "30" } });
    const unmount = effects[effects.length - 1]() as () => void; // the budget box renders last
    unmount();
    expect(set.mock.calls[1]).toEqual(["costBudgetUsd", 30]);
  });
});
