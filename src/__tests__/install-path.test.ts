import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const script = fileURLToPath(new URL("../../install.sh", import.meta.url));
let home = "";

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "agentgrid-path-"));
  mkdirSync(join(home, "bin"));
  writeFileSync(join(home, "bin", "tmux"), "#!/bin/sh\necho 'tmux 3.4'\n", { mode: 0o755 });
});

afterEach(() => {
  rmSync(home, { recursive: true, force: true });
});

function install(shell: string): string {
  return execFileSync("bash", [script], {
    encoding: "utf8",
    env: { ...process.env, HOME: home, SHELL: shell, PATH: `${join(home, "bin")}:${process.env["PATH"] ?? ""}` },
  });
}

describe("install.sh and the PATH", () => {
  it("creates .zshrc for a zsh user who has none", () => {
    install("/bin/zsh");
    expect(existsSync(join(home, ".zshrc"))).toBe(true);
    expect(readFileSync(join(home, ".zshrc"), "utf8")).toContain(".local/bin");
  }, 30_000);

  it("does not put a zsh user's PATH line in .bashrc", () => {
    writeFileSync(join(home, ".bashrc"), "");
    install("/bin/zsh");
    expect(readFileSync(join(home, ".bashrc"), "utf8")).toBe("");
    expect(readFileSync(join(home, ".zshrc"), "utf8")).toContain(".local/bin");
  }, 30_000);

  it("says so when it finds no file to write the PATH line to", () => {
    expect(install("/bin/bash")).toContain("Add ~/.local/bin to your PATH");
  }, 30_000);
});
