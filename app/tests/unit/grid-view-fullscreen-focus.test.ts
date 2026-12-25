import { describe, it, expect, vi } from "vitest";

// The runner has no DOM, so keep hook state by hand and call the component as a function.
const hooks = vi.hoisted(() => ({ state: [] as unknown[], cursor: 0 }));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => {
    const i = hooks.cursor++;
    if (!(i in hooks.state)) hooks.state[i] = typeof initial === "function" ? initial() : initial;
    const set = (next: unknown) => {
      hooks.state[i] = typeof next === "function" ? next(hooks.state[i]) : next;
    };
    return [hooks.state[i], set];
  },
  useEffect: () => {},
  useRef: (initial: unknown) => ({ current: initial }),
  useCallback: (fn: unknown) => fn,
}));
vi.mock("../../src/renderer/src/components/TerminalPane", () => ({ TerminalPane: () => null }));
vi.mock("../../src/renderer/src/components/ErrorBoundary", () => ({ ErrorBoundary: () => null }));

import { GridView } from "../../src/renderer/src/components/GridView";

type Node = { type: unknown; props: Record<string, any> };

function nodes(tree: unknown): Node[] {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!tree || typeof tree !== "object") return [];
  const node = tree as Node;
  return [node, ...nodes(node.props?.children)];
}

const pane = (id: string, col: number) => ({
  id,
  label: id,
  status: "idle" as const,
  agent: "claude" as const,
  cwd: "/tmp",
  row: 0,
  col,
  rowSpan: 1,
  colSpan: 1,
});

describe("Fullscreen in the pane menu", () => {
  it("focuses the pane it zooms, so keys do not act on a hidden pane", () => {
    const onPaneFocus = vi.fn();
    const onPaneZoom = vi.fn();
    const render = () => {
      hooks.cursor = 0;
      return nodes(
        GridView({
          grid: { rows: 1, cols: 2, panes: [pane("a", 0), pane("b", 1)] },
          focusedPaneId: "a",
          zoomedPaneId: null,
          onPaneFocus,
          onPaneZoom,
          onPaneClose: () => {},
          onPaneRename: () => {},
        }),
      );
    };

    const cells = render().filter((n) => n.props?.onContextMenu);
    cells[1].props.onContextMenu({ preventDefault: () => {}, clientX: 10, clientY: 10 });
    render()
      .find((n) => n.props?.role === "menuitem" && n.props.children === "Fullscreen")!
      .props.onClick();

    expect(onPaneZoom).toHaveBeenCalledWith("b");
    expect(onPaneFocus).toHaveBeenCalledWith("b");
  });
});
