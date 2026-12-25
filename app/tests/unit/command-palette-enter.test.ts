import { describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CommandPalette } from "../../src/renderer/src/components/CommandPalette";

type El = { type: unknown; props: Record<string, unknown> };

/** Path from the root element down to the first element of the given host type. */
function pathTo(node: unknown, type: string): El[] | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = pathTo(child, type);
      if (found) return found;
    }
    return null;
  }
  if (!node || typeof node !== "object" || !("props" in node)) return null;
  const el = node as El;
  if (el.type === type) return [el];
  const rest = pathTo(el.props.children, type);
  return rest ? [el, ...rest] : null;
}

/** Deliver a keydown the way React does: the target first, then each ancestor. */
function pressKey(path: El[], key: string): void {
  let stopped = false;
  const event = {
    key,
    nativeEvent: { isComposing: false },
    preventDefault: () => {},
    stopPropagation: () => {
      stopped = true;
    },
  };
  for (const el of [...path].reverse()) {
    if (stopped) break;
    (el.props.onKeyDown as ((e: typeof event) => void) | undefined)?.(event);
  }
}

describe("CommandPalette keyboard", () => {
  it("runs the selected command once when Enter is pressed in the input", () => {
    const action = vi.fn();
    const onClose = vi.fn();
    let tree: unknown;
    function Probe() {
      tree = CommandPalette({
        isOpen: true,
        onClose,
        commands: [{ id: "grid-2x3", label: "New 2x3 Grid", action }],
      });
      return null;
    }
    renderToStaticMarkup(createElement(Probe));

    const path = pathTo(tree, "input");
    expect(path).not.toBeNull();
    pressKey(path!, "Enter");

    expect(action).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
