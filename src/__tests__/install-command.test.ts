import { afterEach, describe, expect, it, vi } from "vitest";

// Every shell command fails: the agent is not on PATH, and npm cannot install it.
vi.mock("node:child_process", () => ({
  execSync: vi.fn(() => {
    throw new Error("command failed");
  }),
  execFileSync: vi.fn(),
}));

import { cmdInstall } from "../commands/agents.js";

describe("cmdInstall", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("exits 1 and prints no tick when the install fails", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const exit = vi.spyOn(process, "exit").mockImplementation(() => {
      throw new Error("exit");
    });

    expect(() => cmdInstall("codex")).toThrow("exit");
    expect(exit).toHaveBeenCalledWith(1);
    expect(log.mock.calls.flat().join("\n")).not.toContain("✓");
  });
});
