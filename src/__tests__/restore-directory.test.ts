import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const { home } = vi.hoisted(() => ({
  home: `/tmp/agentgrid-restore-test-${process.pid}`,
}));

vi.mock("../lib/constants.js", () => ({
  SESSIONS_DIR: `${home}/.agentgrid/sessions`,
  SESSION_NAME: "test",
}));
vi.mock("../lib/tmux.js", () => ({
  ensureInsideTmux: vi.fn(),
  getCurrentWindowId: vi.fn(() => "@1"),
  sendKeys: vi.fn(() => true),
  setPaneOption: vi.fn(),
  selectLayout: vi.fn(),
  selectPane: vi.fn(),
  tmuxRun: vi.fn(() => ""),
}));

import { cmdRestore } from "../commands/sessions.js";
import { sendKeys } from "../lib/tmux.js";

const CD = "cd '/tmp/My Project'";

beforeAll(() => {
  mkdirSync(join(home, ".agentgrid", "sessions"), { recursive: true });
  mkdirSync(join(home, "bin"), { recursive: true });
  const pane = { pane: 1, label: "Web", command: "", directory: "/tmp/My Project" };
  writeFileSync(
    join(home, ".agentgrid", "sessions", "team.json"),
    JSON.stringify({ name: "team", panes: [pane] }),
  );
  // A stand-in for tmux that only writes down how it was called.
  writeFileSync(
    join(home, "bin", "tmux"),
    '#!/bin/bash\necho "$*" >> "$HOME/tmux.log"\nif [ "$1" = display-message ]; then echo @1; fi\nexit 0\n',
    { mode: 0o755 },
  );
});

afterAll(() => {
  rmSync(home, { recursive: true, force: true });
});

describe("restore into a folder with a space in its name", () => {
  it("quotes the folder in the TypeScript CLI", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    cmdRestore("team");
    expect(sendKeys).toHaveBeenCalledWith("@1.1", CD, true);
    log.mockRestore();
  });

  it("quotes the folder in the bash CLI", () => {
    const script = fileURLToPath(new URL("../../agentgrid", import.meta.url));
    const run = spawnSync("bash", [script, "restore", "team"], {
      encoding: "utf-8",
      env: {
        ...process.env,
        HOME: home,
        TMUX: "/tmp/test,0,0",
        PATH: `${join(home, "bin")}:${process.env["PATH"]}`,
      },
    });
    expect(run.status).toBe(0);
    expect(readFileSync(join(home, "tmux.log"), "utf-8")).toContain(`${CD} Enter`);
  }, 15000);
});
