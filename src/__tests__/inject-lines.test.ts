import { expect, it, vi } from "vitest";

vi.mock("../lib/tmux.js", () => ({
  ensureInsideTmux: vi.fn(),
  resolvePane: vi.fn((pane: string) => pane),
  sendKeys: vi.fn(() => true),
  tmuxRun: vi.fn(() => ""),
  capturePaneOutput: vi.fn(() => ""),
}));
vi.mock("../lib/run-log.js", () => ({ recordRun: vi.fn() }));

import { cmdInject } from "../commands/send.js";
import { sendKeys, tmuxRun } from "../lib/tmux.js";

it("pastes a short mission of several lines as one piece, then presses Enter once", () => {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  cmdInject("%1", { message: "Fix the login form.\nDo not touch the API." });
  const paste = vi
    .mocked(tmuxRun)
    .mock.calls.map((c) => c[0])
    .find((args) => args[0] === "paste-buffer");
  expect(paste).toContain("-p");
  expect(vi.mocked(sendKeys).mock.calls).toEqual([["%1", "", true]]);
  log.mockRestore();
});
