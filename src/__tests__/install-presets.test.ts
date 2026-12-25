import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

const root = (rel: string): string => fileURLToPath(new URL(`../../${rel}`, import.meta.url));
const presets = (dir: string): string[] => readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
let home = "";

afterEach(() => {
  rmSync(home, { recursive: true, force: true });
});

describe("presets from the one-line installer", () => {
  it("downloads every preset in presets/", () => {
    home = mkdtempSync(join(tmpdir(), "agentgrid-presets-"));
    const bin = join(home, "bin");
    mkdirSync(bin);
    writeFileSync(join(bin, "tmux"), "#!/bin/sh\necho 'tmux 3.4'\n", { mode: 0o755 });
    // A stand-in curl: it writes a marker to the file after -o.
    writeFileSync(
      join(bin, "curl"),
      '#!/bin/sh\nwhile [ $# -gt 0 ]; do\n  if [ "$1" = "-o" ]; then echo downloaded > "$2"; fi\n  shift\ndone\n',
      { mode: 0o755 },
    );

    execFileSync("bash", [], {
      cwd: home,
      input: readFileSync(root("install.sh")),
      stdio: ["pipe", "ignore", "ignore"],
      env: { ...process.env, HOME: home, PATH: `${bin}:${process.env["PATH"] ?? ""}` },
    });

    expect(presets(join(home, ".agentgrid", "presets"))).toEqual(presets(root("presets")));
  }, 30_000);
});
