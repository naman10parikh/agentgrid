import { afterEach, expect, it, vi } from "vitest";

// The unit tests have no DOM: small stand-ins for the hooks let the component run as a plain function
const hooks = vi.hoisted(() => ({
  slots: [] as unknown[],
  cursor: 0,
  effects: [] as Array<() => void>,
}));

vi.mock("react", async (importOriginal) => {
  const slot = (init: () => unknown): number => {
    const i = hooks.cursor++;
    if (!(i in hooks.slots)) hooks.slots[i] = init();
    return i;
  };
  return {
    ...(await importOriginal<typeof import("react")>()),
    useState: (init: unknown) => {
      const i = slot(() => (typeof init === "function" ? init() : init));
      const set = (v: unknown) => {
        hooks.slots[i] = typeof v === "function" ? v(hooks.slots[i]) : v;
      };
      return [hooks.slots[i], set];
    },
    useRef: (init: unknown) => hooks.slots[slot(() => ({ current: init }))],
    useCallback: (fn: unknown) => fn,
    // First render only, after the component has returned
    useEffect: (fn: () => void) => {
      slot(() => hooks.effects.push(fn));
    },
  };
});

vi.mock("lucide-react", () => ({
  Search: "svg",
  Play: "svg",
  Plus: "svg",
  Trash2: "svg",
  Copy: "svg",
  ChevronRight: "svg",
  ChevronDown: "svg",
}));

const { PresetBrowser } = await import("../../src/renderer/src/components/PresetBrowser");

type Node = { props: Record<string, any> };

function elements(node: unknown): Node[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !("props" in node)) return [];
  const el = node as Node;
  return [el, ...elements(el.props.children)];
}

function render(onLoad: (name: string) => void): Node[] {
  hooks.cursor = 0;
  const tree = PresetBrowser({ onLoad });
  for (const effect of hooks.effects.splice(0)) effect();
  return elements(tree);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it("loads a preset once when it is double-clicked", async () => {
  vi.stubGlobal("window", {
    api: {
      preset: {
        list: async () => ["my-team"],
        history: async () => [],
        info: async () => ({ grid: { rows: 1, cols: 1, panes: [{ id: "a", label: "Agent 1" }] } }),
      },
    },
  });
  const onLoad = vi.fn();
  render(onLoad);
  await new Promise((resolve) => setTimeout(resolve, 0));

  const row = render(onLoad).find((el) => el.props.onContextMenu)!;
  row.props.onClick({ detail: 1 });
  row.props.onClick({ detail: 2 });

  expect(onLoad).toHaveBeenCalledTimes(1);
  expect(onLoad).toHaveBeenCalledWith("my-team");
});
