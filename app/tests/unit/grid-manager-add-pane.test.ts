import { describe, it, expect, vi } from "vitest";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-test-add-pane-${Date.now()}`);

vi.mock("os", async () => {
  const actual = await vi.importActual<typeof import("os")>("os");
  return { ...actual, homedir: () => TEST_HOME };
});

const { GridManager } = await import("../../src/main/grid-manager");

describe("GridManager addPane after a removal", () => {
  it("fills the free cell instead of covering an open pane", () => {
    const gm = new GridManager();
    const grid = gm.create(2, 2, "claude", "/tmp");
    gm.removePane(grid.panes[0].id);

    const added = gm.addPane("claude", "/tmp")!;

    expect([added.row, added.col]).toEqual([0, 0]);
    const cells = gm.getAllPanes().map((p) => `${p.row},${p.col}`);
    expect(new Set(cells).size).toBe(4);
  });
});
