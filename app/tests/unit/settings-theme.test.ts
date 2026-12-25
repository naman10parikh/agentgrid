import { describe, it, expect, vi, afterEach } from "vitest";

// The tests run in node with no DOM, so the hooks are stubbed and the element tree is read directly.
// Settings opens on its "general" section; the stub opens it on "appearance" instead.
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => [initial === "general" ? "appearance" : initial, () => {}],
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

describe("Settings theme", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not offer the light theme, which has no colours yet", () => {
    vi.stubGlobal("window", { api: {} });
    const tree = nodes(Settings({ isOpen: true, onClose: () => {} }));
    const button = (theme: string) =>
      tree.find((n) => n.type === "button" && [n.props.children].flat().includes(theme));

    expect(button("dark").props.disabled).toBe(false);
    expect(button("light").props.disabled).toBe(true);
    expect(tree).toContain("Only dark is ready. Light is not ready yet.");
  });
});
