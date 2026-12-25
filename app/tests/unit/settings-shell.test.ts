import { describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Settings, loadSettings } from "../../src/renderer/src/components/Settings";

describe("Settings default tool: Shell (no agent)", () => {
  it("offers the plain shell as custom, the CliTool that launches no agent", () => {
    const html = renderToStaticMarkup(createElement(Settings, { isOpen: true, onClose: () => {} }));
    expect(html).toContain('<option value="custom">Shell (no agent)</option>');
    expect(html).not.toContain('value="shell"');
  });

  it("reads a shell default saved by an older version as custom, and leaves other tools alone", async () => {
    let defaultAgent = "shell";
    vi.stubGlobal("window", { api: { settings: { getAll: async () => ({ defaultAgent }) } } });
    expect((await loadSettings()).defaultAgent).toBe("custom");
    defaultAgent = "codex";
    expect((await loadSettings()).defaultAgent).toBe("codex");
    vi.unstubAllGlobals();
  });
});
