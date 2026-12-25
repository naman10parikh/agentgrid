import { describe, it, expect, vi, afterEach } from "vitest";

// The tests run in node with no DOM, so the hooks are stubbed and the element tree is read directly.
// Settings opens on its "general" section; the stub opens it on "keys" instead.
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => [initial === "general" ? "keys" : initial, () => {}],
  useEffect: () => {},
  useCallback: (fn: unknown) => fn,
  useRef: (initial: unknown) => ({ current: initial }),
}));

import { Settings } from "../../src/renderer/src/components/Settings";

function nodes(node: any): any[] {
  if (Array.isArray(node)) return node.flatMap(nodes);
  if (typeof node === "string") return [node];
  if (!node || typeof node !== "object") return [];
  if (typeof node.type === "function") return nodes(node.type(node.props));
  return [node, ...nodes(node.props?.children)];
}

describe("Settings API keys", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not claim to store a key that it does not store", () => {
    const set = vi.fn(async () => {});
    const setItem = vi.fn();
    vi.stubGlobal("window", { api: { settings: { set } }, localStorage: { setItem } });
    vi.stubGlobal("localStorage", { setItem });

    const tree = nodes(Settings({ isOpen: true, onClose: () => {} }));
    const input = tree.find((n) => n.props?.type === "password");
    input.props.onChange({ target: { value: "example" } });
    expect(set).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();

    const text = tree.filter((n) => typeof n === "string").join(" ");
    expect(text).not.toContain("stored in localStorage");
    expect(text).toContain("Keys are not saved");
  });
});
