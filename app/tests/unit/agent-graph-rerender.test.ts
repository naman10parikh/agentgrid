import { describe, it, expect } from "vitest";
import { createElement, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AgentGraph } from "../../src/renderer/src/components/AgentGraph";
import type { GridLayout } from "../../src/shared/types";

describe("AgentGraph re-render", () => {
  it("does not rebuild its nodes when it re-renders with the same grid", () => {
    // The label is read only while graph nodes are built, so it counts the builds.
    let builds = 0;
    const pane = {
      id: "p1",
      get label() {
        builds++;
        return "Agent 1";
      },
      status: "idle",
      agent: "claude",
      cwd: "/tmp",
      row: 0,
      col: 0,
      rowSpan: 1,
      colSpan: 1,
    };
    const grid = { rows: 1, cols: 1, panes: [pane] } as unknown as GridLayout;

    let renders = 0;
    function Probe() {
      const [pass, setPass] = useState(0);
      renders++;
      AgentGraph({ grid });
      if (pass === 0) setPass(1);
      return null;
    }
    renderToStaticMarkup(createElement(Probe));

    expect(renders).toBe(2);
    expect(builds).toBe(1);
  });
});
