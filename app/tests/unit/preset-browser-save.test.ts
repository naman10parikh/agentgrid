import { describe, it, expect, vi, afterEach } from "vitest";

// The tests run in node with no DOM, so the hooks are stubbed and the element tree is read directly.
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => [initial, () => {}],
  useEffect: () => {},
  useCallback: (fn: unknown) => fn,
  useRef: (initial: unknown) => ({ current: initial }),
}));

const save = vi.fn(async (_name: string) => true);
vi.stubGlobal("window", { api: { preset: { save, list: async () => [] } } });

function find(node: any, match: (el: any) => boolean): any {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = find(child, match);
      if (found) return found;
    }
    return null;
  }
  if (!node || typeof node !== "object") return null;
  return match(node) ? node : find(node.props?.children, match);
}

describe("PresetBrowser save button", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("gives two saves in the same minute different names, so neither overwrites the other", async () => {
    const { PresetBrowser } = await import("../../src/renderer/src/components/PresetBrowser");
    const button = find(
      PresetBrowser({}),
      (el) => el.props?.title === "Save current grid as preset",
    );

    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-25T10:30:05.000Z"));
    button.props.onClick();
    vi.setSystemTime(new Date("2026-12-25T10:30:40.000Z"));
    button.props.onClick();

    expect(save).toHaveBeenCalledTimes(2);
    const [first, second] = save.mock.calls.map(([name]) => name);
    expect(first).not.toBe(second);
    // The name becomes a file name, so it stays plain
    expect(first).toMatch(/^preset-[\d-]+$/);
  });
});
