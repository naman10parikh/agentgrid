import { describe, it, expect, vi } from "vitest";

// Settings opens on its "general" section; the stub opens it on "models" instead.
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useState: (initial: unknown) => actual.useState(initial === "general" ? "models" : initial),
  };
});

const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { Settings } = await import("../../src/renderer/src/components/Settings");

describe("Settings model help", () => {
  // The right-click menu of a pane has no model item; the gear opens the panel that has the picker
  it("points to the gear for the model of one pane", () => {
    const html = renderToStaticMarkup(createElement(Settings, { isOpen: true, onClose: () => {} }));
    expect(html).toContain("Per-Pane Override");
    expect(html).toContain("Click the gear in a pane header to change its model");
    expect(html).not.toContain("Right-click");
  });
});
