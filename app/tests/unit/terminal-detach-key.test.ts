import { describe, it, expect, vi, afterEach } from "vitest";
import { TerminalManager } from "../../src/main/terminal-manager";
import { tmuxExec, tmuxSessionName } from "../../src/main/tmux-helper";

// A run from inside tmux would refuse to attach
delete process.env.TMUX;

// Uses real tmux, on the unit tests' own server (vitest.config.ts)
describe("TerminalManager detach key", () => {
  const tm = new TerminalManager();

  afterEach(() => {
    tm.killAll();
    tm.removeAllListeners();
  });

  it("keeps the pane attached when the tmux prefix and d are typed", async () => {
    const onData = vi.fn();
    tm.on("data", onData);
    tm.spawn("detach-1", "/tmp");
    // The person's own tmux config may set another prefix
    tmuxExec("set-option", "-t", tmuxSessionName("detach-1"), "prefix", "C-b");
    await vi.waitFor(() => expect(onData).toHaveBeenCalled(), { timeout: 4000, interval: 50 });

    tm.write("detach-1", "\x02d");
    await new Promise((resolve) => setTimeout(resolve, 1000));

    expect(tm.has("detach-1")).toBe(true);
  }, 10000);
});
