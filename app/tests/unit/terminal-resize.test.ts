import { describe, it, expect, vi, afterEach } from "vitest";
import { TerminalManager } from "../../src/main/terminal-manager";
import { tmuxExec, tmuxSessionName } from "../../src/main/tmux-helper";

// Uses real tmux, on the unit tests' own server (vitest.config.ts)
describe("TerminalManager resize", () => {
  const tm = new TerminalManager();

  afterEach(() => {
    tm.killAll();
    tm.removeAllListeners();
  });

  it("resizes the tmux window along with the terminal", async () => {
    tm.spawn("resize-1", "/tmp");
    tm.resize("resize-1", 120, 40);

    await vi.waitFor(
      () =>
        expect(
          tmuxExec("display-message", "-p", "-t", tmuxSessionName("resize-1"), "#{window_width}"),
        ).toBe("120"),
      { timeout: 4000, interval: 100 },
    );
  });
});
