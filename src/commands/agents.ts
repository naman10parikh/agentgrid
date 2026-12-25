import chalk from "chalk";
import {
  listKnownAgents,
  checkAgentInstalled,
  installAgent,
  getAgentInstallCmd,
  getAgentInstallHint,
  getAgentInstallPage,
} from "../lib/agents.js";
import { KNOWN_AGENTS } from "../lib/constants.js";

export function cmdAgents(): void {
  console.log(`\n${chalk.bold("⚡ CLI Agents")}\n`);
  const agents = listKnownAgents();
  for (const a of agents) {
    if (a.installed) {
      console.log(
        `  ${chalk.green("●")} ${chalk.bold(a.name)} ${chalk.dim(a.version ?? "")}`,
      );
    } else {
      console.log(
        `  ${chalk.red("○")} ${a.name} ${chalk.dim(getAgentInstallHint(a.name))}`,
      );
    }
  }
  console.log(`\n  ${chalk.cyan("agentgrid install <agent>")}   Install one`);
  console.log(
    `  ${chalk.cyan("agentgrid install-all")}       Install all missing`,
  );
  console.log(
    `  ${chalk.dim("Any command works as an agent — not limited to this list")}\n`,
  );
}

export function cmdInstall(agent: string): void {
  if (!agent) {
    cmdAgents();
    return;
  }

  if (agent === "all") {
    const failed: string[] = [];
    for (const a of KNOWN_AGENTS) {
      if (!checkAgentInstalled(a)) {
        console.log(chalk.magenta("[agentgrid]") + ` Installing ${a}...`);
        // An agent with no command only gets its vendor's page shown: that is a skip, not a failure.
        if (!installAgent(a) && getAgentInstallCmd(a)) failed.push(a);
      }
    }
    if (failed.length > 0) {
      console.error(chalk.red("[agentgrid]") + ` Could not install: ${failed.join(" ")}`);
      process.exit(1);
    }
    console.log(chalk.magenta("[agentgrid]") + ` ${chalk.green("Done")}`);
    return;
  }

  if (checkAgentInstalled(agent)) {
    console.log(chalk.magenta("[agentgrid]") + ` ${agent} already installed`);
    return;
  }

  const cmd = getAgentInstallCmd(agent);
  const page = getAgentInstallPage(agent);
  if (!cmd && page) {
    console.log(
      chalk.magenta("[agentgrid]") + ` No verified package for ${chalk.bold(agent)}. Install it from ${page}`,
    );
    return;
  }
  if (!cmd) {
    console.error(
      chalk.red("[agentgrid]") +
        ` Unknown agent: ${chalk.bold(agent)}. Run ${chalk.cyan("agentgrid agents")} to see available agents.`,
    );
    process.exit(1);
  }

  console.log(
    chalk.magenta("[agentgrid]") + ` Installing ${chalk.bold(agent)}...`,
  );
  if (!installAgent(agent)) {
    console.error(
      chalk.red("[agentgrid]") + ` Could not install ${chalk.bold(agent)}. Run it yourself: ${cmd}`,
    );
    process.exit(1);
  }
  console.log(chalk.magenta("[agentgrid]") + ` ${chalk.green("✓ " + agent)}`);
}
