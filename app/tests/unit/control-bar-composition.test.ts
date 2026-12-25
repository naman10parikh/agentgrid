import { describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ControlBar } from "../../src/renderer/src/components/ControlBar";

type El = {
  type: unknown;
  props: {
    children?: unknown;
    value?: string;
    onChange: (e: unknown) => void;
    onKeyDown: (e: unknown) => void;
  };
};

function findInput(node: unknown): El | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findInput(child);
      if (found) return found;
    }
    return null;
  }
  if (!node || typeof node !== "object" || !("props" in node)) return null;
  const el = node as El;
  return el.type === "input" ? el : findInput(el.props.children);
}

describe("ControlBar broadcast input", () => {
  it("does not broadcast on the Enter that confirms an input method conversion", () => {
    const onBroadcast = vi.fn();
    let input: El | null = null;
    function Probe() {
      input = findInput(
        ControlBar({ grid: { rows: 1, cols: 1, panes: [] }, onBroadcast, onSave: () => {} }),
      );
      if (!input!.props.value) input!.props.onChange({ target: { value: "nihongo" } });
      return null;
    }
    renderToStaticMarkup(createElement(Probe));
    expect(input!.props.value).toBe("nihongo");

    input!.props.onKeyDown({ key: "Enter", nativeEvent: { isComposing: true } });
    expect(onBroadcast).not.toHaveBeenCalled();

    input!.props.onKeyDown({ key: "Enter", nativeEvent: { isComposing: false } });
    expect(onBroadcast).toHaveBeenCalledTimes(1);
    expect(onBroadcast).toHaveBeenCalledWith("nihongo");
  });
});
