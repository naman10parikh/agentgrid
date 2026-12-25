import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, expect, afterEach } from "vitest";
import { TerminalManager } from "../../src/main/terminal-manager";

// Uses real tmux, on the unit tests' own server (vitest.config.ts)
describe("TerminalManager with a missing folder", () => {
  const tm = new TerminalManager();

  afterEach(() => {
    tm.killAll();
    tm.removeAllListeners();
  });

  it("reports an error instead of starting the pane in the home folder", () => {
    const errors: string[] = [];
    tm.on("error", (payload: { error: string }) => errors.push(payload.error));
    const gone = join(tmpdir(), `agentgrid-gone-${Date.now()}`);

    tm.spawn("gone-1", gone);

    expect(tm.has("gone-1")).toBe(false);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain(gone);
  });
});
