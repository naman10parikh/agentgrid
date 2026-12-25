import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const root = (rel: string): string => fileURLToPath(new URL(`../../${rel}`, import.meta.url));
const script = root("install.sh");
let home = "";
let env: NodeJS.ProcessEnv = {};

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "agentgrid-sound-"));
  const bin = join(home, "bin");
  mkdirSync(bin);
  mkdirSync(join(home, ".claude"));
  // Stand-ins: no real tmux is touched, and the players only write down what they were asked to play.
  writeFileSync(join(bin, "tmux"), "#!/bin/sh\necho 'tmux 3.4'\n", { mode: 0o755 });
  for (const player of ["afplay", "paplay"]) {
    writeFileSync(join(bin, player), '#!/bin/sh\necho "$@" >> "$HOME/played"\n', { mode: 0o755 });
  }
  env = { ...process.env, HOME: home, PATH: `${bin}:${process.env["PATH"] ?? ""}` };
});

afterEach(() => {
  rmSync(home, { recursive: true, force: true });
});

function stopHook(): string {
  const settings = JSON.parse(readFileSync(join(home, ".claude", "settings.json"), "utf8"));
  return settings.hooks.Stop[0].hooks[0].command as string;
}

function setDoneSound(file: string): void {
  writeFileSync(join(home, ".agentgrid", "config.json"), JSON.stringify({ sounds: { done: file } }));
}

function runHook(): void {
  execFileSync("bash", ["-c", `${stopHook()} wait`], { env, stdio: "ignore" });
}

async function expectPlayed(file: string): Promise<void> {
  const played = join(home, "played");
  await vi.waitFor(() => expect(readFileSync(played, "utf8").trim()).toBe(file), { timeout: 5_000 });
}

describe("the sound in the hooks install.sh writes", () => {
  it("follows the sound settings, and is silent when they are off", async () => {
    execFileSync("bash", [script], { env, stdio: "ignore" });
    const custom = join(home, "tada.mp3");
    writeFileSync(custom, "sound");

    setDoneSound(custom);
    runHook();
    await expectPlayed(custom);

    rmSync(join(home, "played"));
    setDoneSound(""); // what "agentgrid sound off" writes
    runHook();
    expect(existsSync(join(home, "played"))).toBe(false);
  }, 30_000);

  it("still plays after the installed copy is deleted for the clone's", async () => {
    execFileSync("bash", [script], { env, stdio: "ignore" });
    rmSync(join(home, ".local", "bin", "agentgrid"));
    symlinkSync(root("agentgrid"), join(home, "bin", "agentgrid"));
    const custom = join(home, "tada.mp3");
    writeFileSync(custom, "sound");

    setDoneSound(custom);
    runHook();
    await expectPlayed(custom);
  }, 30_000);

  it("moves a hook from an older install to the settings", () => {
    const status = join(home, ".local", "bin", "agentgrid-pane-status");
    const command = `${status} done 2>/dev/null; afplay /System/Library/Sounds/Glass.aiff &`;
    writeFileSync(
      join(home, ".claude", "settings.json"),
      JSON.stringify({ hooks: { Stop: [{ matcher: "", hooks: [{ type: "command", command }] }] } }),
    );
    execFileSync("bash", [script], { env, stdio: "ignore" });
    expect(stopHook()).toContain("agentgrid play-sound done");
  }, 30_000);
});
