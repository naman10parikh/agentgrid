import { describe, it, expect, vi } from "vitest";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-test-sub-grid-${Date.now()}`);

vi.mock("os", async () => {
  const actual = await vi.importActual<typeof import("os")>("os");
  return { ...actual, homedir: () => TEST_HOME };
});

const { GridManager } = await import("../../src/main/grid-manager");

describe("GridManager nested sub-grids", () => {
  it("counts depth from the parent pane's own grid and stops at maxDepth", () => {
    const gm = new GridManager();
    let parentId = gm.create(1, 1, "claude", "/tmp").panes[0].id;

    for (const depth of [1, 2, 3]) {
      const sub = gm.createSubGrid(parentId, 1, 1, "claude", "/tmp");
      expect(sub!.depth).toBe(depth);
      parentId = sub!.panes[0].id;
    }

    expect(gm.createSubGrid(parentId, 1, 1, "claude", "/tmp")).toBeNull();
    expect(gm.getSubGrids()).toHaveLength(3);
  });
});
