import chalk from "chalk";
import {
  ensureInsideTmux,
  getPaneCount,
  ownPane,
  ownWindowOrExit,
  sendKeys,
  setPaneOption,
  selectLayout,
  tmuxRun,
} from "../lib/tmux.js";
import { SESSION_NAME } from "../lib/constants.js";

export function cmdName(name: string): void {
  ensureInsideTmux(SESSION_NAME);
  if (!name) {
    console.error(chalk.red("[agentgrid]") + " Usage: agentgrid name <name>");
    process.exit(1);
  }
  setPaneOption(ownPane(), "@pane_label", name);
  console.log(chalk.magenta("[agentgrid]") + ` Named: ${chalk.bold(name)}`);
}

export function cmdEqualize(): void {
  ensureInsideTmux(SESSION_NAME);
  selectLayout(ownWindowOrExit(), "tiled");
  console.log(chalk.magenta("[agentgrid]") + " Equalized");
}

export function cmdSwap(direction: string): void {
  ensureInsideTmux(SESSION_NAME);
  switch (direction) {
    case "up":
    case "prev":
      tmuxRun(["swap-pane", "-U", "-t", ownPane()]);
      console.log(chalk.magenta("[agentgrid]") + " Swapped up");
      break;
    case "down":
    case "next":
      tmuxRun(["swap-pane", "-D", "-t", ownPane()]);
      console.log(chalk.magenta("[agentgrid]") + " Swapped down");
      break;
    case "":
    case undefined:
      console.log(`\n${chalk.bold("Swap & arrange panes:")}`);
      console.log(
        `  ${chalk.cyan("agentgrid swap up")}     Swap with previous pane`,
      );
      console.log(
        `  ${chalk.cyan("agentgrid swap down")}   Swap with next pane`,
      );
      console.log("");
      break;
    default:
      console.error(
        chalk.red("[agentgrid]") + " Usage: agentgrid swap [up|down]",
      );
  }
}

export function cmdAdd(direction = "right", agent?: string): void {
  ensureInsideTmux(SESSION_NAME);

  const flag = direction === "down" || direction === "d" ? "-v" : "-h";
  const windowId = ownWindowOrExit();
  const added = tmuxRun(["split-window", flag, "-t", ownPane(), "-c", "#{pane_current_path}", "-P", "-F", "#{pane_id}"]);
  if (!added) {
    console.error(chalk.red("[agentgrid]") + " Nothing added: tmux could not split this pane");
    process.exit(1);
  }

  const paneCount = getPaneCount(windowId);
  setPaneOption(added, "@pane_label", `Pane ${paneCount}`);
  setPaneOption(added, "@pane_status", "");

  if (agent) {
    let cmd = agent;
    if (agent === "claude") cmd = "claude --effort max";
    sendKeys(added, cmd, true);
    console.log(
      chalk.magenta("[agentgrid]") + ` Added pane → ${chalk.bold(agent)}`,
    );
  } else {
    console.log(chalk.magenta("[agentgrid]") + ` Added pane (${direction})`);
  }

  selectLayout(windowId, "tiled");
}

export function cmdKill(): void {
  ensureInsideTmux(SESSION_NAME);
  const windowId = ownWindowOrExit();
  const count = getPaneCount(windowId);
  while (getPaneCount(windowId) > 1) {
    const panes = tmuxRun(["list-panes", "-t", windowId, "-F", "#{pane_index}"]);
    const last = panes.split("\n").filter(Boolean).pop();
    if (last) tmuxRun(["kill-pane", "-t", `${windowId}.${last}`]);
  }
  console.log(chalk.magenta("[agentgrid]") + ` Cleared (was ${count} panes)`);
}
