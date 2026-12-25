import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const react = vi.hoisted(() => ({ states: [] as unknown[] }));

// Enough of React to call the component once as a function, with the state each test sets
vi.mock("react", () => ({
  useState: (initial: unknown) => [react.states.length ? react.states.shift() : initial, () => {}],
  useRef: (initial: unknown) => ({ current: initial }),
  useCallback: (fn: unknown) => fn,
}));

import { TabBar } from "../../src/renderer/src/components/TabBar";

function findAll(node: any, match: (props: any) => boolean): any[] {
  if (Array.isArray(node)) return node.flatMap((child) => findAll(child, match));
  if (!node || typeof node !== "object" || !node.props) return [];
  return [...(match(node.props) ? [node] : []), ...findAll(node.props.children, match)];
}

const panes = ["a", "b"].map((id, col) => ({
  id,
  label: `Agent ${id}`,
  status: "idle" as const,
  agent: "claude" as const,
  cwd: "/tmp",
  row: 0,
  col,
  rowSpan: 1,
  colSpan: 1,
}));

function pressOnFirstTab(key: string) {
  const onFocus = vi.fn();
  const preventDefault = vi.fn();
  const tree = TabBar({
    panes,
    focusedPaneId: "a",
    onFocus,
    onClose: () => {},
    onRename: () => {},
  });
  const [tab] = findAll(tree, (props) => props.role === "tab");
  tab.props.onKeyDown({ key, preventDefault });
  return { onFocus, preventDefault };
}

describe("TabBar keys", () => {
  beforeEach(() => {
    react.states = [];
    vi.stubGlobal("document", { querySelector: () => null });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(["ArrowLeft", "ArrowRight", "Home", "End"])(
    "leaves %s to the input while the tab is being renamed",
    (key) => {
      react.states = ["a", "Bakend", null, null]; // editingId, editValue, dragIndex, dropIndex
      const { onFocus, preventDefault } = pressOnFirstTab(key);
      expect(onFocus).not.toHaveBeenCalled();
      expect(preventDefault).not.toHaveBeenCalled();
    },
  );

  it("still moves between tabs when nothing is being renamed", () => {
    const { onFocus } = pressOnFirstTab("ArrowRight");
    expect(onFocus).toHaveBeenCalledWith("b");
  });
});
