import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const react = vi.hoisted(() => ({ states: [] as unknown[], setters: [] as any[] }));

// Enough of React to call the component once as a function, with the state each test sets
vi.mock("react", () => ({
  useState: (initial: unknown) => {
    const setter = vi.fn();
    react.setters.push(setter);
    return [react.states.length ? react.states.shift() : initial, setter];
  },
  useRef: (initial: unknown) => ({ current: initial }),
  useCallback: (fn: unknown) => fn,
}));

import { TabBar } from "../../src/renderer/src/components/TabBar";

function findAll(node: any, match: (node: any) => boolean): any[] {
  if (Array.isArray(node)) return node.flatMap((child) => findAll(child, match));
  if (!node || typeof node !== "object" || !node.props) return [];
  return [...(match(node) ? [node] : []), ...findAll(node.props.children, match)];
}

/** Sends a mouse event to the rename input and lets it bubble to the tab, as the browser does */
function mouseOnInput(handler: "onClick" | "onDoubleClick") {
  const onFocus = vi.fn();
  const tree = TabBar({
    panes: [
      {
        id: "a",
        label: "Agent 1",
        status: "idle",
        agent: "claude",
        cwd: "/tmp",
        row: 0,
        col: 0,
        rowSpan: 1,
        colSpan: 1,
      },
    ],
    focusedPaneId: null,
    onFocus,
    onClose: () => {},
    onRename: () => {},
  });
  const [tab] = findAll(tree, (node) => node.props.role === "tab");
  const [input] = findAll(tree, (node) => node.type === "input");
  let stopped = false;
  const event = {
    stopPropagation: () => {
      stopped = true;
    },
  };
  input.props[handler]?.(event);
  if (!stopped) tab.props[handler]?.(event);
  return { onFocus, setEditValue: react.setters[1] };
}

describe("TabBar mouse while renaming", () => {
  beforeEach(() => {
    react.states = ["a", "Backend API", null, null]; // editingId, editValue, dragIndex, dropIndex
    react.setters = [];
    vi.stubGlobal("requestAnimationFrame", () => 0);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps the typed name when a word in it is double-clicked", () => {
    const { setEditValue } = mouseOnInput("onDoubleClick");
    expect(setEditValue).not.toHaveBeenCalled();
  });

  it("does not focus the pane's terminal when the input is clicked", () => {
    const { onFocus } = mouseOnInput("onClick");
    expect(onFocus).not.toHaveBeenCalled();
  });
});
