import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../commands/sessions.js", () => ({ cmdSave: vi.fn(), cmdRestore: vi.fn() }));

import { cmdRestore } from "../commands/sessions.js";

const argv = process.argv;

/** Run the CLI entry point with these arguments. */
async function runCli(...args: string[]): Promise<void> {
  process.argv = ["node", "agentgrid", ...args];
  await import("../index.js");
}

describe("restore --no-start", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.mocked(cmdRestore).mockClear();
  });

  afterEach(() => {
    process.argv = argv;
  });

  it("asks for the layout only", async () => {
    await runCli("restore", "my-grid", "--no-start");
    const restore = (await import("../commands/sessions.js")).cmdRestore;
    expect(restore).toHaveBeenCalledWith("my-grid", { noStart: true });
  });

  it("starts the agents without the flag", async () => {
    await runCli("restore", "my-grid");
    const restore = (await import("../commands/sessions.js")).cmdRestore;
    expect(restore).toHaveBeenCalledWith("my-grid", { noStart: false });
  });
});
