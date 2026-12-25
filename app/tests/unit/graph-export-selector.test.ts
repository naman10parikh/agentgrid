import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AgentGraph } from "../../src/renderer/src/components/AgentGraph";

describe("graph export", () => {
  it("App's export selector names the class of the graph's svg", () => {
    const appPath = fileURLToPath(new URL("../../src/renderer/src/App.tsx", import.meta.url));
    const selector = readFileSync(appPath, "utf-8").match(/svgSelector="\.([\w-]+)"/)?.[1];
    expect(selector).toBeTruthy();
    const svgTag = renderToStaticMarkup(createElement(AgentGraph, { panes: [] })).match(
      /<svg[^>]*>/,
    )?.[0];
    expect(svgTag).toContain(`class="${selector}"`);
  });
});
