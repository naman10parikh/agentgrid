import { describe, it, expect, vi, afterEach } from "vitest";
import { TerminalManager } from "../../src/main/terminal-manager";
import { tmuxExec, tmuxSessionName } from "../../src/main/tmux-helper";

// Uses real tmux, on the unit tests' own server (vitest.config.ts)
describe("TerminalManager pane environment", () => {
  const tm = new TerminalManager();

  afterEach(() => {
    tm.killAll();
    tm.removeAllListeners();
  });

  it("gives the pane's own variables to its shell", async () => {
    tm.spawn("env-1", "/tmp", 80, 24, { AG_PROBE: "from-preset" });
    const target = `${tmuxSessionName("env-1")}:`;
    tmuxExec("send-keys", "-t", target, "echo got-$AG_PROBE", "Enter");
    await vi.waitFor(
      () => expect(tmuxExec("capture-pane", "-p", "-t", target)).toContain("got-from-preset"),
      { timeout: 10000, interval: 100 },
    );
  }, 15000);
});
