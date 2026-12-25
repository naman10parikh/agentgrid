import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

vi.mock("../lib/tmux.js", () => ({
  ensureInsideTmux: vi.fn(),
  resolvePane: vi.fn((pane: string) => pane),
  sendKeys: vi.fn(() => true),
  tmuxRun: vi.fn(() => ""),
  capturePaneOutput: vi.fn(() => ""),
}));
vi.mock("../lib/run-log.js", () => ({ recordRun: vi.fn() }));

import { cmdInject } from "../commands/send.js";
import { sendKeys } from "../lib/tmux.js";

let dir = "";

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "agentgrid-inject-empty-"));
});

afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

it("refuses an empty file and never presses Enter in the pane", () => {
  const file = join(dir, "mission.md");
  writeFileSync(file, "");
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const exit = vi.spyOn(process, "exit").mockImplementation(() => {
    throw new Error("exit");
  });
  expect(() => cmdInject("%1", { file })).toThrow("exit");
  expect(exit).toHaveBeenCalledWith(1);
  expect(sendKeys).not.toHaveBeenCalled();
  exit.mockRestore();
  error.mockRestore();
  log.mockRestore();
});
