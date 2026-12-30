import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

// Rules for the bash script, each tried on many inputs from a seeded generator. A broken rule prints its input.
const RUNS = 1000;
const SCRIPT = readFileSync(fileURLToPath(new URL("../../agentgrid", import.meta.url)), "utf-8");
const home = mkdtempSync(join(tmpdir(), "agentgrid-bash-rules-"));
afterAll(() => rmSync(home, { recursive: true, force: true }));

let seed = 1;
const random = (below: number): number => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor((seed / 2 ** 32) * below);
};
const pick = <T>(from: ArrayLike<T>): T => from[random(from.length)] as T;
const quote = (text: string): string => "'" + text.replaceAll("'", "'\\''") + "'";
const KEYS = ["End", "up", "Escape", "Enter", "C-c", "Space"];
const PARTS = [...KEYS, "", " ", "fix it", "- fix", "a;", "\\;", "\\", '"', "|", "$(ls)", "two\nlines", "日本", "👩‍💻", "%1", "*", "'"];

/** Run the script's own functions, without its command line, in a bash where tmux is only a function. */
function bash(body: string): string {
  const file = join(home, "run.sh");
  writeFileSync(file, SCRIPT.slice(0, SCRIPT.indexOf("# ─── Main ───")) + body);
  const env = { PATH: process.env["PATH"], LANG: "en_US.UTF-8", HOME: home, TMUX: "test", TMUX_PANE: "%1" };
  return execFileSync("bash", [file], { encoding: "utf-8", maxBuffer: 1e8, env });
}

/** What one tmux call puts into the panes. A last ";" ends a command unless escaped, without -l a key's name is that key,
 * and a line break that is typed acts as Enter, while a paste keeps its lines together. */
function typed(args: string[]): Record<string, string> {
  const panes: Record<string, string> = {};
  let [command, pane, buffer, literal, options] = ["", "", "", false, true];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] ?? "";
    if (arg === ";") [command, literal, options] = ["", false, true];
    else if (!command) command = arg;
    else if (options && arg === "-t") {
      pane = args[++i] ?? "";
      if (command === "paste-buffer") panes[pane] = (panes[pane] ?? "") + buffer;
    } else if (options && arg === "-b") i++;
    else if (options && command === "paste-buffer") continue;
    else if (options && arg === "-l") literal = true;
    else if (options && arg === "--") options = false;
    else {
      options = false;
      const text = arg.replace(/\\;$/, ";");
      const isKey = !literal && KEYS.some((key) => key.toLowerCase() === text.toLowerCase());
      if (command === "set-buffer") buffer = text;
      else panes[pane] = (panes[pane] ?? "") + (isKey ? "<" + text + ">" : text.replaceAll("\n", "<Enter>"));
    }
  }
  return panes;
}

// The command runs in window @1. The person looks at window @2, with the panes %8 and %9.
const TMUX = String.raw`
tmux() {
  case "$1" in
    display-message) case "$*" in *"-t %1 "*) echo @1 ;; *) echo @2 ;; esac ;;
    list-panes) case "$*" in *"@1"*) printf '%s\n' "$OWN" ;; *) printf '%%8 0\n%%9 0\n' ;; esac ;;
    send-keys | set-buffer) printf '%s\1' "$@" >&3; printf '\2' >&3 ;;
  esac
}
ag_record_run() { :; }
date() { :; }
one() { OWN="$1"; cmd_broadcast "$2" 3>&1 2>&1 || true; printf '\4'; }
`;

describe("broadcast", () => {
  it("types the text word for word into the panes of its own window that can take it, and names the others", () => {
    const cases = Array.from({ length: RUNS }, () => ({
      text: pick(PARTS) + pick(PARTS) + pick(PARTS),
      // The mode is tmux's pane_in_mode: 1 while someone scrolls the pane.
      panes: ["%1", "%2", "%3"].slice(0, 1 + random(3)).map((id) => ({ id, mode: random(4) ? 0 : 1 })),
    }));
    const calls = cases.map(({ text, panes }) => {
      return ["one", quote(panes.map((p) => p.id + " " + p.mode).join("\n")), quote(text)].join(" ");
    });
    const answers = bash(TMUX + calls.join("\n") + "\n").split("\x04");
    cases.forEach(({ text, panes }, run) => {
      const input = JSON.stringify({ text, panes });
      const sent = (answers[run] ?? "").split("\x02");
      const said = sent.pop() ?? "";
      const got: Record<string, string> = {};
      for (const call of sent) Object.assign(got, typed(call.split("\x01").slice(0, -1)));
      const free = text.trim() ? panes.filter((p) => !p.mode).map((p) => p.id) : [];
      expect(got, input).toEqual(Object.fromEntries(free.map((id) => [id, text + "<Enter>"])));
      const missed = free.length ? panes.filter((p) => p.mode).map((p) => " " + p.id).join("") : "";
      expect(/Broadcast to \S*\[1m(\d+)/.exec(said)?.[1], input).toBe(free.length ? String(free.length) : undefined);
      expect(/Not sent to:([ %\d]*)/.exec(said)?.[1] ?? "", input).toBe(missed);
    });
  }, 120000);
});

describe("status --json", () => {
  it("is JSON, and gives each pane the status, label and command that tmux holds", () => {
    const panes = Array.from({ length: RUNS }, (_, i) => ({
      ref: pick(["main", 'my "work"', "日本"]) + ":1." + i,
      status: pick(["", "done", "running", "needs-input"]),
      label: (pick(PARTS) + pick(PARTS) + pick(PARTS)).replaceAll("\n", "\t"),
      command: pick(["zsh", "node", "2.1.76"]),
    }));
    // Like tmux, it fills in whatever format the script asks for.
    const names = { "#{session_name}:#{window_index}.#{pane_index}": "ref", "#{@pane_status}": "status" };
    const all = { ...names, "#{@pane_label}": "label", "#{pane_current_command}": "command" };
    writeFileSync(
      join(home, "fill.cjs"),
      "for (const pane of " + JSON.stringify(panes) + ") console.log(Object.entries(" + JSON.stringify(all) +
        ").reduce((line, [field, key]) => line.split(field).join(pane[key]), process.argv.at(-1)));",
    );
    const out = bash('tmux() { node "$HOME/fill.cjs" "$4"; }\ncmd_status --json\n');
    const got = (JSON.parse(out) as { panes: unknown[] }).panes;
    panes.forEach(({ status, label, ...pane }, i) => {
      const want = { ...pane, status: status || "idle", label: label.replaceAll("\t", " ") || "(unnamed)" };
      expect(got[i]).toEqual(want);
    });
    expect(got).toHaveLength(RUNS);
  }, 120000);
});
