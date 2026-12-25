import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../lib/tmux.js", () => ({
  ensureInsideTmux: vi.fn(),
  listPanes: vi.fn(() => []),
  normalizeAgentName: vi.fn((raw: string) => raw),
  capturePaneOutput: vi.fn(() => ""),
  resolvePane: vi.fn((pane: string) => pane),
}));

import { cmdMonitor } from "../commands/monitor.js";

describe("cmdMonitor interval", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    vi.spyOn(process, "on").mockImplementation(() => process);
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("refuses an interval that would refresh without a pause, and starts no timer", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const exit = vi.spyOn(process, "exit").mockImplementation(() => {
      throw new Error("exit");
    });

    for (const interval of [0, -1, Number.NaN, 3_000_000]) {
      expect(() => cmdMonitor({ interval })).toThrow("exit");
    }
    expect(exit).toHaveBeenCalledWith(1);
    expect(String(error.mock.calls[0]?.[0])).toContain("--interval");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("still refreshes on a normal interval", () => {
    cmdMonitor({ interval: 2 });
    expect(vi.getTimerCount()).toBe(1);
  });
});
