import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";

// Every agent is missing and every install fails. Hermes and Cursor have a page, not a command.
vi.mock("../lib/agents.js", () => ({
  checkAgentInstalled: vi.fn(() => false),
  installAgent: vi.fn(() => false),
  getAgentInstallCmd: vi.fn((a: string) => (["hermes", "cursor"].includes(a) ? "" : "npm install -g test")),
  getAgentInstallHint: vi.fn(() => ""),
  getAgentInstallPage: vi.fn(() => ""),
  listKnownAgents: vi.fn(() => []),
}));

import { cmdInstall } from "../commands/agents.js";

let home = "";

afterEach(() => {
  vi.restoreAllMocks();
  if (home) rmSync(home, { recursive: true, force: true });
  home = "";
});

describe("install-all when installs fail", () => {
  it("fails and names the agents in the shell script", () => {
    home = mkdtempSync(join(tmpdir(), "agentgrid-install-all-"));
    const bin = join(home, "bin");
    mkdirSync(bin);
    // Stand-ins, so nothing real is ever installed.
    for (const tool of ["npm", "pip", "brew"]) writeFileSync(join(bin, tool), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
    const script = fileURLToPath(new URL("../../agentgrid", import.meta.url));
    const run = spawnSync("bash", [script, "install-all"], {
      encoding: "utf8",
      env: { ...process.env, HOME: home, PATH: `${bin}:/usr/bin:/bin` },
    });
    expect(run.stderr).toContain("Could not install:");
    expect(run.stdout).not.toContain("Done");
    expect(run.status).toBe(1);
  });

  it("fails and names the agents in the TypeScript CLI", () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(process, "exit").mockImplementation((code) => {
      throw new Error(`exit ${code}`);
    });
    expect(() => cmdInstall("all")).toThrow("exit 1");
    const said = String(error.mock.calls[0]?.[0]);
    expect(said).toContain("claude");
    expect(said).not.toContain("hermes");
  });
});
