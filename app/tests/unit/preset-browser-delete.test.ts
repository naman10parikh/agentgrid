import { afterEach, describe, expect, it, vi } from "vitest";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-test-preset-delete-${Date.now()}`);

vi.mock("os", async () => {
  const actual = await vi.importActual<typeof import("os")>("os");
  return { ...actual, homedir: () => TEST_HOME };
});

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
const { GridManager } = await import("../../src/main/grid-manager");

type Node = { props: Record<string, any> };

function elements(node: unknown): Node[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !("props" in node)) return [];
  const el = node as Node;
  return [el, ...elements(el.props.children)];
}

function render(): Node[] {
  hooks.cursor = 0;
  const tree = PresetBrowser({});
  for (const effect of hooks.effects.splice(0)) effect();
  return elements(tree);
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Opens the right-click menu of the only preset and returns its Delete button, if it has one */
async function openMenu(isBuiltIn: boolean, confirmed: boolean) {
  hooks.slots.length = 0;
  const remove = vi.fn(async () => true);
  vi.stubGlobal("window", {
    confirm: () => confirmed,
    api: {
      preset: {
        list: async () => ["my-team"],
        history: async () => [],
        info: async () => ({ isBuiltIn, panes: [{ name: "Lead", agent: "claude" }] }),
        delete: remove,
      },
    },
  });
  render();
  await settle();
  const row = render().find((el) => el.props.onContextMenu)!;
  row.props.onContextMenu({ preventDefault: () => {}, clientX: 0, clientY: 0 });
  // The menu's Delete is the only button that holds the text "Delete"
  const button = render().find(
    (el) => el.props.onClick && elements(el.props.children).some((c) => c.props.children === "Delete") && el.props.style?.color === "#ef4444",
  );
  return { button, remove };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("deleting a preset", () => {
  it("offers Delete for the user's own preset and removes it once confirmed", async () => {
    const { button, remove } = await openMenu(false, true);
    expect(button).toBeDefined();
    button!.props.onClick();
    await settle();
    expect(remove).toHaveBeenCalledWith("my-team");
  });

  it("keeps the preset when the person cancels", async () => {
    const { button, remove } = await openMenu(false, false);
    button!.props.onClick();
    await settle();
    expect(remove).not.toHaveBeenCalled();
  });

  it("does not offer Delete for a built-in preset", async () => {
    const { button } = await openMenu(true, true);
    expect(button).toBeUndefined();
  });

  it("tells a saved preset from one that is not in the user's folder", () => {
    const gm = new GridManager();
    gm.create(1, 1, "claude", "/tmp");
    gm.savePreset("my-team");
    expect(gm.isUserPreset("my-team")).toBe(true);
    expect(gm.isUserPreset("never-saved")).toBe(false);
  });
});
