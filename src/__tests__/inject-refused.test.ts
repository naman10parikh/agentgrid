import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// sendKeys stays real: text with a NUL byte can never be passed to tmux.
vi.mock("../lib/tmux.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/tmux.js")>()),
  ensureInsideTmux: vi.fn(),
  resolvePane: vi.fn(() => "%999999"),
}));

import { cmdInject } from "../commands/send.js";

describe("cmdInject when the text is refused", () => {
  let dir: string;
  const savedLog = process.env["AGENTGRID_RUN_LOG"];

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "agentgrid-inject-"));
    process.env["AGENTGRID_RUN_LOG"] = join(dir, "runs.jsonl");
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (savedLog === undefined) delete process.env["AGENTGRID_RUN_LOG"];
    else process.env["AGENTGRID_RUN_LOG"] = savedLog;
    rmSync(dir, { recursive: true, force: true });
  });

  it("exits 1 and logs an error for a short UTF-16 file", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(process, "exit").mockImplementation((code) => {
      throw new Error(`exit ${code}`);
    });
    const file = join(dir, "mission.txt");
    writeFileSync(file, Buffer.from("write the tests", "utf16le"));

    expect(() => cmdInject("Worker", { file })).toThrow("exit 1");
    expect(log).not.toHaveBeenCalled();
    const entry = JSON.parse(readFileSync(join(dir, "runs.jsonl"), "utf-8"));
    expect(entry).toMatchObject({ command: "inject", outcome: "error" });
  });
});
