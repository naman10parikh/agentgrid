import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

const script = fileURLToPath(new URL("../../install.sh", import.meta.url));
let home = "";

afterEach(() => {
  rmSync(home, { recursive: true, force: true });
});

describe("install.sh", () => {
  it("leaves Claude Code settings it cannot parse as they are", () => {
    home = mkdtempSync(join(tmpdir(), "agentgrid-install-"));
    // A stand-in tmux, so the installer never tries to install the real one.
    const bin = join(home, "bin");
    mkdirSync(bin);
    writeFileSync(join(bin, "tmux"), "#!/bin/sh\necho 'tmux 3.4'\n", { mode: 0o755 });
    const settings = join(home, ".claude", "settings.json");
    mkdirSync(join(home, ".claude"));
    const before = '{\n  "permissions": { "deny": ["Read(.env)"] },\n}\n';
    writeFileSync(settings, before);

    const out = execFileSync("bash", [script], {
      encoding: "utf8",
      env: { ...process.env, HOME: home, PATH: `${bin}:${process.env["PATH"] ?? ""}` },
    });

    expect(readFileSync(settings, "utf8")).toBe(before);
    expect(out).toContain("Hooks NOT installed");
  }, 30_000);
});
