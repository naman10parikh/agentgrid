import { describe, it, expect, vi } from "vitest";

// The tests run in node with no DOM, so the hooks are stubbed and the element tree is read directly.
// State is kept between renders, and Settings opens on its "license" section.
const cells: unknown[] = [];
const effects: Array<() => unknown> = [];
let at = 0;

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => {
    const i = at++;
    if (!(i in cells)) cells[i] = initial === "general" ? "license" : initial;
    const setCell = (v: unknown) => {
      cells[i] = typeof v === "function" ? v(cells[i]) : v;
    };
    return [cells[i], setCell];
  },
  useEffect: (effect: () => unknown) => void effects.push(effect),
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
  effects.length = 0;
  return flat(Settings({ isOpen: true, onClose: () => {} }));
}

describe("Settings license box", () => {
  it("keeps the plan of the stored key while another key is typed or refused", async () => {
    vi.stubGlobal("window", {
      api: {
        license: {
          get: async () => "AGRID-STORED-KEY",
          validate: async () => ({ valid: false, message: "Invalid key" }),
        },
      },
    });
    await render();
    for (const effect of [...effects]) effect();
    await new Promise((resolve) => setTimeout(resolve));

    let nodes = await render();
    expect(nodes).toContain("PRO");
    expect(nodes).toContain("License activated");

    nodes.find((n) => n?.type === "input").props.onChange({ target: { value: "AGRID" } });
    nodes = await render();
    expect(nodes).toContain("PRO");
    expect(nodes).not.toContain("License activated");

    await nodes.find((n) => n?.props?.children === "Activate").props.onClick();
    nodes = await render();
    expect(nodes).toContain("Invalid key");
    expect(nodes).toContain("PRO");
    vi.unstubAllGlobals();
  });
});
