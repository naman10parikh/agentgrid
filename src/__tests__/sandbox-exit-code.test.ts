import { afterEach, describe, expect, it, vi } from "vitest";

// Mock the E2B SDK: like the real one, `commands.run` throws CommandExitError when the command exits non-zero.
vi.mock("e2b", () => {
  class CommandExitError extends Error {
    exitCode = 3;
    stdout = "2 tests failed\n";
    stderr = "see above\n";
  }
  return {
    CommandExitError,
    Sandbox: {
      create: async () => ({
        sandboxId: "sbx-test",
        commands: {
          run: async () => {
            throw new CommandExitError("exit status 3");
          },
        },
        kill: async () => true,
      }),
    },
  };
});

import { runInSandbox } from "../commands/sandbox.js";

describe("runInSandbox", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns the output and the exit code of a command that fails", async () => {
    vi.stubEnv("E2B_API_KEY", "test");
    vi.stubEnv("AGENTGRID_RUN_LOG", "/dev/null");
    const res = await runInSandbox("echo 2 tests failed; exit 3");
    expect(res.exitCode).toBe(3);
    expect(res.stdout).toBe("2 tests failed\n");
    expect(res.stderr).toBe("see above\n");
  });
});
