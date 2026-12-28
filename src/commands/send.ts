import chalk from "chalk";
import {
  readFileSync,
  writeFileSync as writeTmpFile,
  unlinkSync,
} from "node:fs";
import {
  ensureInsideTmux,
  sendKeys,
  capturePaneOutput,
  resolvePane,
  tmuxRun,
} from "../lib/tmux.js";
import { SESSION_NAME } from "../lib/constants.js";
import { recordRun } from "../lib/run-log.js";

/** The pane id for what the caller typed, or exit 1 with the reason */
function paneIdOrExit(pane: string): string {
  try {
    return resolvePane(pane);
  } catch (err) {
    console.error(
      chalk.red("[agentgrid]") +
        ` ${err instanceof Error ? err.message : String(err)}`,
    );
    process.exit(1);
  }
}

/**
 * The pane id to type into, or exit 1. While a pane is in copy mode (someone is scrolling it), tmux takes typed keys
 * as scroll commands, so the text would never reach the agent.
 */
function typablePaneOrExit(command: "send" | "inject", pane: string): string {
  const target = paneIdOrExit(pane);
  const mode = tmuxRun([
    "display-message",
    "-p",
    "-t",
    target,
    "#{pane_in_mode}",
  ]);
  if (Number(mode) > 0) {
    console.error(
      chalk.red("[agentgrid]") +
        ` Nothing sent: ${pane} is in tmux copy mode (someone is scrolling it). Press q in that pane, then try again.`,
    );
    recordRun({
      command,
      args: [pane],
      durationMs: 0,
      outcome: "error",
      error: "pane is in copy mode",
    });
    process.exit(1);
  }
  return target;
}

/** Send a message to a specific pane */
export function cmdSend(pane: string, message: string): void {
  const start = Date.now();
  ensureInsideTmux(SESSION_NAME);

  // Spaces alone would only press Enter, and that could accept whatever the agent is asking.
  if (!pane || !message.trim()) {
    console.error(
      chalk.red("[agentgrid]") + ' Usage: agentgrid send <pane> "message"',
    );
    console.error('  Example: agentgrid send %42 "Fix the auth bug"');
    process.exit(1);
  }

  if (sendKeys(typablePaneOrExit("send", pane), message, true) === false) {
    console.error(
      chalk.red("[agentgrid]") +
        ` tmux refused the message for ${pane}. For long text use: agentgrid inject <pane> --file <path>`,
    );
    recordRun({
      command: "send",
      args: [pane],
      durationMs: Date.now() - start,
      outcome: "error",
      error: "tmux refused the message",
    });
    process.exit(1);
  }
  console.log(
    chalk.magenta("[agentgrid]") +
      ` Sent to ${chalk.bold(pane)}: ${chalk.dim(message.slice(0, 60))}${message.length > 60 ? "..." : ""}`,
  );
  // Observability: a send injects a prompt into an agent pane — record it.
  recordRun({
    command: "send",
    args: [pane],
    durationMs: Date.now() - start,
    outcome: "ok",
    note: `${message.length} chars`,
  });
}

/** Read/capture output from a specific pane */
export function cmdRead(pane: string, opts?: { lines?: number }): void {
  ensureInsideTmux(SESSION_NAME);

  if (!pane) {
    console.error(chalk.red("[agentgrid]") + " Usage: agentgrid read <pane>");
    process.exit(1);
  }

  const output = capturePaneOutput(paneIdOrExit(pane));
  if (!output.trim()) {
    console.log(chalk.dim(`(pane ${pane} is empty)`));
    return;
  }

  const lines = output.split("\n");
  const limit = opts?.lines ?? lines.length;
  // slice(-0) would be every line.
  if (limit <= 0) return;
  console.log(lines.slice(-limit).join("\n"));
}

/** Inject a file's contents as a prompt into a specific pane */
export function cmdInject(
  pane: string,
  opts: { file?: string; message?: string },
): void {
  const start = Date.now();
  ensureInsideTmux(SESSION_NAME);

  if (!pane) {
    console.error(
      chalk.red("[agentgrid]") +
        " Usage: agentgrid inject <pane> --file <path>",
    );
    process.exit(1);
  }

  const target = typablePaneOrExit("inject", pane);
  let content: string;
  if (opts.file) {
    try {
      content = readFileSync(opts.file, "utf-8");
    } catch {
      console.error(chalk.red("[agentgrid]") + ` File not found: ${opts.file}`);
      process.exit(1);
    }
  } else if (opts.message) {
    content = opts.message;
  } else {
    console.error(
      chalk.red("[agentgrid]") + " Provide --file <path> or --message <text>",
    );
    process.exit(1);
  }

  // With no text, only the Enter would reach the pane, and it could accept whatever the agent is asking.
  if (!content.trim()) {
    console.error(
      chalk.red("[agentgrid]") +
        ` Nothing to inject: ${opts.file ?? "the message"} is empty`,
    );
    process.exit(1);
  }

  let sent: boolean;
  // For long content, write to a temp file and use clipboard-style injection
  // to avoid tmux send-keys escaping issues
  // Text with several lines is pasted too: typed, each line break would act as Enter in a shell or Aider.
  if (content.length > 500 || content.includes("\n")) {
    // Write temp file and use tmux load-buffer approach
    const buffer = `agentgrid-inject-${process.pid}-${Date.now()}`;
    const tmpFile = `/tmp/${buffer}.txt`;
    writeTmpFile(tmpFile, content);
    // Use tmux load-buffer + paste-buffer for safe injection. The buffer has its own name, so an inject
    // running at the same time cannot swap the text; -p keeps the lines together as one paste.
    tmuxRun(["load-buffer", "-b", buffer, tmpFile]);
    tmuxRun(["paste-buffer", "-d", "-p", "-b", buffer, "-t", target]);
    sent = sendKeys(target, "", true); // Press Enter
    try {
      unlinkSync(tmpFile);
    } catch {
      /* cleanup best-effort */
    }
  } else {
    sent = sendKeys(target, content, true);
  }

  if (sent === false) {
    console.error(
      chalk.red("[agentgrid]") +
        ` tmux refused the text for ${pane}. Check that the pane is open and the text is plain UTF-8`,
    );
    recordRun({
      command: "inject",
      args: [pane],
      durationMs: Date.now() - start,
      outcome: "error",
      error: "tmux refused the text",
    });
    process.exit(1);
  }

  const label = opts.file
    ? `file: ${opts.file}`
    : `message (${content.length} chars)`;
  console.log(
    chalk.magenta("[agentgrid]") +
      ` Injected ${chalk.bold(label)} into ${chalk.bold(pane)}`,
  );
  // Observability: injecting a task file/prompt into a pane is state-mutating.
  recordRun({
    command: "inject",
    args: [pane, label],
    durationMs: Date.now() - start,
    outcome: "ok",
  });
}
