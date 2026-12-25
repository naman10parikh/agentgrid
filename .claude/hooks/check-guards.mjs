// The two guards, tested the way Claude Code runs them: a JSON payload on stdin, a decision on stdout.
// Run: node --test .claude/hooks/check-guards.mjs
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import test from "node:test";

const here = dirname(fileURLToPath(import.meta.url));
const HOME = mkdtempSync(join(tmpdir(), "guards-")); // the guards log under HOME, so a test never writes to yours

function refused(hook, tool_name, tool_input) {
  const r = spawnSync("node", [join(here, hook)], {
    input: JSON.stringify({ tool_name, tool_input }),
    env: { ...process.env, HOME },
    encoding: "utf8",
  });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.includes('"permissionDecision":"deny"');
}

const bash = (command) => ["Bash", { command }];
const CASES = {
  "block-dangerous-commands.cjs": [
    [true, ...bash("git push origin main --force")],
    [true, ...bash("git push -f origin main")],
    [true, ...bash("git push origin +main")],
    [true, ...bash("git push origin +refs/heads/main")],
    [true, ...bash("git push --force")],
    [true, ...bash("git reset --hard")],
    [true, ...bash("git -C ../x reset --hard HEAD~1")],
    [true, ...bash("git clean -fd")],
    [true, ...bash("git -C ../x clean -fd")],
    [true, ...bash("cat .env")],
    [true, ...bash("rm -rf ~")],
    [false, ...bash("git push origin main")],
    [false, ...bash("git push --follow-tags origin main")],
    [false, ...bash("git push --force-with-lease origin feature")],
    [false, ...bash("git push && rm -f tmp.txt")],
    [false, ...bash("git commit -m 'fix: the -f flag'")],
  ],
  "protect-secrets.cjs": [
    [true, "Read", { file_path: "/x/.env" }],
    [true, "Write", { file_path: "/x/.env.local" }],
    [true, "NotebookEdit", { notebook_path: "/x/.env" }],
    [true, "Grep", { pattern: "KEY", path: "/x/.env" }],
    [true, "Grep", { pattern: "KEY", glob: ".env" }],
    [true, ...bash("cat .env .env.example")],
    [true, ...bash("grep KEY .env")],
    [true, ...bash('grep -n KEY ".env.local"')],
    [true, ...bash("cp .env.example .env")],
    [false, "Read", { file_path: "/x/.env.example" }],
    [false, "Grep", { pattern: "process.env", path: "/x/src" }],
    [false, ...bash("cat .env.example")],
    [false, ...bash('grep ".env" README.md')],
    [false, ...bash('grep -rn "process.env" src')],
    [false, ...bash("grep foo src && git check-ignore .env")],
  ],
};

for (const [hook, rows] of Object.entries(CASES))
  for (const [want, tool, input] of rows)
    test(`${hook} ${want ? "refuses" : "passes"} ${tool} ${Object.values(input).join(" ")}`, () =>
      assert.equal(refused(hook, tool, input), want));
