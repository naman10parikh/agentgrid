import { execFileSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// A stand-in tmux: it names two panes, writes down what they are sent, and like the real one takes text that starts
// with a dash for a flag unless "--" comes first.
const TMUX = [
  "#!/bin/bash",
  'case "$1" in',
  "  display-message) echo @1 ;;",
  "  list-panes) echo %1; echo %2 ;;",
  "  send-keys)",
  "    shift 3",
  '    [ "$1" = -l ] && shift',
  '    case "$1" in --) shift ;; -*) exit 1 ;; esac',
  '    echo "$1" >> "$SENT" ;;',
  "esac",
].join("\n");

describe("agentgrid broadcast", () => {
  let dir: string;

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "agentgrid-broadcast-"));
    writeFileSync(join(dir, "tmux"), TMUX);
    chmodSync(join(dir, "tmux"), 0o755);
  });

  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("sends a message that starts with a dash to every pane", () => {
    const sent = join(dir, "sent");
    writeFileSync(sent, "");
    execFileSync("bash", [resolve("agentgrid"), "broadcast", "- fix it"], {
      env: {
        PATH: dir + delimiter + (process.env.PATH ?? ""),
        HOME: dir,
        TMUX: "stand-in",
        SENT: sent,
        AGENTGRID_RUN_LOG: join(dir, "runs.jsonl"),
      },
    });
    expect(readFileSync(sent, "utf8")).toBe("- fix it\n- fix it\n");
  });
});
