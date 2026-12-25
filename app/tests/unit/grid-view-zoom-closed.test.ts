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

describe("GridView after the zoomed pane is closed", () => {
  it("shows the panes that are left", () => {
    const html = renderToStaticMarkup(
      createElement(GridView, {
        grid: {
          rows: 1,
          cols: 2,
          panes: [
            {
              id: "b",
              label: "b",
              status: "idle",
              agent: "claude",
              cwd: "/tmp",
              row: 0,
              col: 1,
              rowSpan: 1,
              colSpan: 1,
            },
          ],
        },
        focusedPaneId: "b",
        zoomedPaneId: "closed",
        onPaneFocus: () => {},
        onPaneClose: () => {},
        onPaneRename: () => {},
      }),
    );
    expect(html).toContain('data-terminal="b"');
    expect(html).not.toContain("visibility:hidden");
  });
});
