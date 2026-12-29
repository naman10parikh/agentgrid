import chalk from "chalk";
import {
  ensureInsideTmux,
  getCurrentWindowId,
  sendKeys,
  tmuxRunRaw,
} from "../lib/tmux.js";
import { SESSION_NAME } from "../lib/constants.js";
import { recordRun } from "../lib/run-log.js";

export function cmdBroadcast(text: string): void {
  const start = Date.now();
  ensureInsideTmux(SESSION_NAME);

  if (!text) {
    console.error(
      chalk.red("[agentgrid]") + " Usage: agentgrid broadcast <text>",
    );
    process.exit(1);
  }

  const windowId = getCurrentWindowId();
  const raw = tmuxRunRaw(`list-panes -t ${windowId} -F '#{pane_id} #{pane_in_mode}'`);
  const panes = raw.split("\n").filter(Boolean).map((line) => line.split(" "));

  if (panes.length === 0) {
    console.error(
      chalk.red("[agentgrid]") + " No panes found in current window",
    );
    process.exit(1);
  }

  // In copy mode (someone is scrolling the pane) tmux takes typed keys as scroll commands, so skip that pane and name it.
  let count = 0;
  const missed: string[] = [];
  for (const [pid = "", mode] of panes) {
    if (mode === "0" && sendKeys(pid, text, true)) count++;
    else missed.push(pid);
  }
  if (missed.length > 0) {
    console.log(
      chalk.magenta("[agentgrid]") +
        ` Not sent to: ${missed.join(" ")} (in tmux copy mode, or refused). Press q there, then use: agentgrid send`,
    );
  }
  if (count === 0) process.exit(1);

  console.log(
    chalk.magenta("[agentgrid]") +
      ` Broadcast to ${chalk.bold(String(count))} panes`,
  );
}
