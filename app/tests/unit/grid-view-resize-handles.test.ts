import { describe, it, expect, vi } from "vitest";

// The runner has no DOM, so call the component as a function with its first state.
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => [typeof initial === "function" ? initial() : initial, () => {}],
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

describe("GridView resize handles", () => {
  const all = nodes(
    GridView({
      grid: { rows: 3, cols: 3, panes: [] },
      focusedPaneId: null,
      onPaneFocus: () => {},
      onPaneClose: () => {},
      onPaneRename: () => {},
    }),
  );
  const stylesOf = (cursor: string) =>
    all.map((n) => n.props?.style).filter((style) => style?.cursor === cursor);

  // A pane has a minimum height, so a row's share of the total does not say where its border is.
  // Both lines are needed: with no end line, an absolute child's area runs to the container's edge.
  it("sit on the border of their own row, wherever the browser puts it", () => {
    const rows = stylesOf("row-resize");
    expect(rows.map((style) => style.gridRow)).toEqual(["1 / 2", "2 / 3"]);
    for (const style of rows) {
      expect(style.gridColumn).toBe("1 / -1");
      expect(style.bottom).toBe(-3);
      expect(style.top).toBeUndefined();
    }
  });

  it("sit on the border of their own column and span every row", () => {
    const cols = stylesOf("col-resize");
    expect(cols.map((style) => style.gridColumn)).toEqual(["1 / 2", "2 / 3"]);
    for (const style of cols) {
      expect(style.gridRow).toBe("1 / -1");
      expect(style.right).toBe(-3);
      expect(style.left).toBeUndefined();
    }
  });
});
