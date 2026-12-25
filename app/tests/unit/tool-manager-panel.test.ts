import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ToolManager, loadTools } from "../../src/renderer/src/components/ToolManager";

describe("Tools panel", () => {
  it("shows no made-up servers and no switch that changes nothing", () => {
    const html = renderToStaticMarkup(createElement(ToolManager));
    expect(html).not.toContain("github");
    expect(html).not.toContain("context7");
    expect(html).not.toContain('title="Disable"');
  });

  it("lists the servers and skills of each open pane's folder, once per folder", async () => {
    const asked: string[] = [];
    const api = {
      grid: {
        get: async () => ({
          rows: 1,
          cols: 3,
          panes: [{ cwd: "/work/a" }, { cwd: "/work/a" }, { cwd: "/work/b" }],
        }),
      },
      tools: {
        getConfig: async (cwd: string) => {
          asked.push(cwd);
          return cwd === "/work/a"
            ? { agent: "claude", flags: [], mcps: ["payments"], skills: ["review"] }
            : { agent: "claude", flags: [], mcps: ["payments"], skills: [] };
        },
      },
    };

    const tools = await loadTools(api as unknown as Parameters<typeof loadTools>[0]);

    expect(asked).toEqual(["/work/a", "/work/b"]);
    expect(tools.mcps.map((m) => `${m.path}:${m.name}`)).toEqual([
      "/work/a/.mcp.json:payments",
      "/work/b/.mcp.json:payments",
    ]);
    expect(tools.skills.map((s) => s.path)).toEqual(["/work/a/.claude/skills/review"]);
  });
});
