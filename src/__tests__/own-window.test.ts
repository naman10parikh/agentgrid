import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

// Both CLIs: the bash script that people run, and dist/index.js, which repeats most of its commands.
const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const CLIS = [["bash", at("../../agentgrid")], ["node", at("../../dist/index.js")]] as const;

// A stand-in for tmux that writes down each call. The command runs in pane %1 of window @1. The person looks at window @2,
// where an agent works in %20 and in %21. A kill leaves one pane less, so that the loop in "kill" ends.
const TMUX = String.raw`#!/bin/sh
printf '%s\n' "$*" >> "$AG_LOG"
case "$*" in
  "display-message -p -t %1 #{window_id}") echo @1 ;;
  "display-message -p -t"*) exit 1 ;;
  "display-message -p #{window_id}") echo @2 ;;
  display-message*) echo work ;;
  split-window*) echo %9 ;;
  list-panes*)
    case "$*" in *"-t @1"*) panes="%1 %2" ;; *) panes="%20 %21" ;; esac
    for f; do :; done
    left=$((2 - $(grep -c '^kill-pane' "$AG_LOG")))
    i=0
    for p in $panes; do
      i=$((i + 1))
      [ "$i" -le "$left" ] || continue
      echo "$f" | sed "s|#{pane_id}|$p|; s|#{pane_index}|$i|; s|#{pane_current_command}|$AG_RUNS|; s|#{pane_in_mode}|$([ "$i" = 2 ] && echo "$AG_MODE" || echo 0)|; s|#{pane_pid}|1|; s|#{@[a-z_]*}||g; s|#{pane_current_path}|/tmp|"
    done ;;
esac
`;

let home: string;
const log = () => readFileSync(join(home, "tmux.log"), "utf-8").split("\n").filter((l) => l && !/^(display-message|list-panes -a)/.test(l));
const run = (cli: readonly [string, string], args: string[], env: Record<string, string> = {}) =>
  spawnSync(cli[0], [cli[1], ...args], {
    encoding: "utf-8",
    timeout: 20_000,
    env: { ...process.env, HOME: home, TMUX: "test", TMUX_PANE: "%1", AG_RUNS: "claude", AG_MODE: "0", AG_LOG: join(home, "tmux.log"), PATH: `${join(home, "bin")}:${process.env["PATH"]}`, ...env },
  });

beforeAll(() => {
  home = mkdtempSync(join(tmpdir(), "agentgrid-own-window-"));
  mkdirSync(join(home, "bin"));
  mkdirSync(join(home, ".agentgrid", "sessions"), { recursive: true });
  writeFileSync(join(home, "bin", "tmux"), TMUX, { mode: 0o755 });
  writeFileSync(join(home, "bin", "claude"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
  const pane = { pane: 1, label: "Web", command: "claude", directory: "/tmp" };
  writeFileSync(join(home, ".agentgrid", "sessions", "team.json"), JSON.stringify({ name: "team", panes: [pane, { ...pane, pane: 2 }] }));
});
beforeEach(() => writeFileSync(join(home, "tmux.log"), ""));
afterAll(() => rmSync(home, { recursive: true, force: true }));

describe.each(CLIS)("a command run by %s in a window that nobody looks at", (...cli) => {
  it.each([["kill"], ["broadcast", "hi"], ["name", "Web"], ["save", "s"], ["add", "right", "claude"], ["equalize"], ["swap", "up"], ["terminal-setup"]])(
    "%s touches only its own window",
    (...args) => {
      const { stdout, stderr } = run(cli, args);
      const calls = log();
      expect(calls.length, stdout + stderr).toBeGreaterThan(0);
      // Each call names its target: this pane, its window, or the pane that was just added.
      for (const call of calls) expect(call).toMatch(/ -t (%1|%2|%9|@1(\.\d)?)( |$)/);
    },
  );

  it("broadcast names the pane that someone is scrolling, and does not count it", () => {
    const { stdout } = run(cli, ["broadcast", "hi"], { AG_MODE: "1" });
    expect(stdout).toMatch(/Broadcast to \S*1\S* panes/);
    expect(stdout).toMatch(/Not sent to: ?%2/);
    expect(log().some((c) => c.startsWith("send-keys -t %2"))).toBe(false);
  });

  it.each([["1x2", "claude"], ["restore", "team"]])("%s starts nothing when agents already work in the window on screen", (...args) => {
    const busy = run(cli, args);
    expect(busy.status, busy.stdout).toBe(1);
    expect(busy.stderr).toContain("tmux new-window");
    expect(log().filter((c) => !c.startsWith("list-panes"))).toEqual([]);
    const free = run(cli, args, { AG_RUNS: "zsh" });
    expect(free.status, free.stderr).toBe(0);
    expect(log().some((c) => c.startsWith("send-keys -t @2.1 "))).toBe(true);
  });
});
