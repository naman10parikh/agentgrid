import { describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("../../src/renderer/src/components/TerminalPane", async () => {
  const { createElement: h } = await import("react");
  return {
    TerminalPane: ({ pane }: { pane: { id: string } }) => h("i", { "data-terminal": pane.id }),
  };
});

const { GridView } = await import("../../src/renderer/src/components/GridView");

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

describe("GridView zoom", () => {
  it("keeps the other panes mounted but hidden, so their terminals survive", () => {
    const html = renderToStaticMarkup(
      createElement(GridView, {
        grid: { rows: 1, cols: 2, panes: [pane("a", 0), pane("b", 1)] },
        focusedPaneId: "a",
        zoomedPaneId: "a",
        onPaneFocus: () => {},
        onPaneClose: () => {},
        onPaneRename: () => {},
      }),
    );
    expect(html).toMatch(/visibility:visible[^>]*><i data-terminal="a"/);
    expect(html).toMatch(/visibility:hidden[^>]*><i data-terminal="b"/);
  });
});
