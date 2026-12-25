import { describe, it, expect, vi, afterEach } from "vitest";

// The tests run in node with no DOM, so the hooks are stubbed and the element tree is read directly.
// Settings opens on its "general" section; the stub opens it on "github" instead.
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => [initial === "general" ? "github" : initial, () => {}],
  useEffect: () => {},
  useCallback: (fn: unknown) => fn,
  useRef: (initial: unknown) => ({ current: initial }),
}));

import { Settings } from "../../src/renderer/src/components/Settings";

function texts(node: any): string[] {
  if (Array.isArray(node)) return node.flatMap(texts);
  if (typeof node === "string") return [node];
  if (!node || typeof node !== "object") return [];
  if (typeof node.type === "function") return texts(node.type(node.props));
  return texts(node.props?.children);
}

describe("Settings GitHub", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not show Create Issue and Create PR as working: no menu offers them", () => {
    vi.stubGlobal("window", { api: {} });
    const shown = texts(Settings({ isOpen: true, onClose: () => {} }));

    for (const action of ["Create Issue", "Create PR"]) {
      expect(shown[shown.indexOf(action) + 1]).toBe("Not ready yet");
    }
    expect(shown.join(" ")).not.toContain("Right-click");
  });
});
