import { describe, it, expect, vi } from "vitest";

// The tests run in node with no DOM, so the hooks are stubbed and the element tree is read directly.
// State is kept between renders.
const cells: unknown[] = [];
let at = 0;

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => {
    const i = at++;
    if (!(i in cells)) cells[i] = initial;
    const setCell = (v: unknown) => {
      cells[i] = typeof v === "function" ? v(cells[i]) : v;
    };
    return [cells[i], setCell];
  },
  useEffect: () => {},
  useCallback: (fn: unknown) => fn,
  useRef: (initial: unknown) => ({ current: initial }),
}));

function flat(node: any): any[] {
  if (Array.isArray(node)) return node.flatMap(flat);
  if (!node || typeof node !== "object") return [node];
  if (typeof node.type === "function") return flat(node.type(node.props));
  return [node, ...flat(node.props?.children)];
}

async function render() {
  const { Settings } = await import("../../src/renderer/src/components/Settings");
  at = 0;
  return flat(Settings({ isOpen: true, onClose: () => {} }));
}

const effortButton = (nodes: any[], label: string) =>
  nodes.find((n) => n?.type === "button" && n.props.children === label);

describe("Settings save failure", () => {
  it("says so and shows the stored value again", async () => {
    const set = vi.fn(async () => {
      throw new Error("ENOSPC");
    });
    vi.stubGlobal("window", {
      api: { settings: { set, getAll: async () => ({ defaultEffort: "high" }) } },
    });
    let nodes = await render();
    expect(nodes.some((n) => n?.props?.role === "alert")).toBe(false);

    effortButton(nodes, "Low").props.onClick();
    await new Promise((resolve) => setTimeout(resolve));

    nodes = await render();
    expect(set).toHaveBeenCalledWith("defaultEffort", "low");
    expect(nodes.some((n) => n?.props?.role === "alert")).toBe(true);
    expect(effortButton(nodes, "High").props.className).toContain("bg-grid-accent/15");
    expect(effortButton(nodes, "Low").props.className).not.toContain("bg-grid-accent/15");
    vi.unstubAllGlobals();
  });
});
