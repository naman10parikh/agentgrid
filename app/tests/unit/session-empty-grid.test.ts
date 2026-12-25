import { describe, it, expect, vi } from "vitest";
import { join } from "path";
import { tmpdir } from "os";

// Compute test home BEFORE mocking os
const TEST_HOME = join(tmpdir(), `agentgrid-test-empty-session-${Date.now()}`);

vi.mock("os", async () => {
  const actual = await vi.importActual<typeof import("os")>("os");
  return {
    ...actual,
    homedir: () => TEST_HOME,
  };
});

// Import AFTER mock is set up
const { GridManager } = await import("../../src/main/grid-manager");

describe("saveSession with every pane closed", () => {
  it("keeps the last session that has panes", () => {
    const gm = new GridManager();
    const ids = gm.create(2, 2, "claude", "/tmp").panes.map((p) => p.id);
    gm.saveSession();

    for (const id of ids) gm.removePane(id);
    gm.saveSession(); // what the app does when it quits

    const restored = new GridManager().restoreSession();
    expect(restored!.panes.map((p) => p.id)).toEqual(ids);
  });
});
