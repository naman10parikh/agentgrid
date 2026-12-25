import { describe, it, expect, vi } from "vitest";
import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

// Compute test home BEFORE mocking os
const TEST_HOME = join(tmpdir(), `agentgrid-test-preset-cwd-${Date.now()}`);

vi.mock("os", async () => {
  const actual = await vi.importActual<typeof import("os")>("os");
  return {
    ...actual,
    homedir: () => TEST_HOME,
  };
});

// Import AFTER mock is set up
const { GridManager } = await import("../../src/main/grid-manager");

describe("preset without a working directory", () => {
  it("opens its panes in the home folder, as a new grid does", () => {
    const gm = new GridManager();
    const dir = join(TEST_HOME, ".agentgrid", "presets");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, "my-team.json"),
      JSON.stringify({
        description: "My custom team layout",
        panes: [
          { name: "Lead", agent: "claude" },
          { name: "Worker", agent: "codex" },
        ],
      }),
    );

    const grid = gm.loadPreset("my-team");

    expect(grid!.panes.map((p) => p.cwd)).toEqual([TEST_HOME, TEST_HOME]);
  });
});
