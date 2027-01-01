@AGENTS.md

# Claude Code in agentgrid

Everything any coding agent needs is in `AGENTS.md`, imported above. This file holds only what is specific to Claude
Code.

## What loads when you open this repository

- **Hooks** (`.claude/settings.json`): `SessionStart` runs `.claude/hooks/session-context.sh`, which prints the memory
  bootstrap and the newest rules; `PostToolUse` on Write, Edit and Bash runs `.claude/hooks/audit-log.sh`, which
  appends one line per change to `.claude/audit.jsonl` (gitignored); `PreToolUse` runs two guards,
  `block-dangerous-commands.cjs` and `protect-secrets.cjs`, which refuse risky commands and access to secrets.
- **Sub-agents** (`.claude/agents/`): `grid-operator` and `pane-doctor` are agentgrid's own; the other two
  (`security-reviewer` and `performance-analyzer`) are general reviewers for work on this codebase.
- **MCP** (`.mcp.json`): only agentgrid's own server, `agentgrid-mcp`. The inherited development servers (GitHub,
  Context7 and an Obsidian vault) need a token or a relative path, so they live in
  `.mcp.dev.json`. Load them with `claude --mcp-config .mcp.dev.json`.

## The plugin

`.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json` make this repository a Claude Code plugin:
the skills in `skills/`, the two sub-agents, the MCP server and the pane-status hooks in `hooks/hooks.json`.
Check it with `claude plugin validate .` before you change any of those files.

## Working here

- You operate inside the person's tmux. Never test a command that changes panes in your own pane (a grid, `launch`,
  `add`, `swap`, `equalize`, `broadcast`, `restore`, `kill`): it acts on your own window, or on the one the person is watching. Use `pnpm eval`, which runs every grid on a private tmux server.
- Push a branch and open a pull request to `main`, as `CONTRIBUTING.md` says. CI runs on the pull request.
- Act, then test as a user: `pnpm build && pnpm test && pnpm eval`, then the command you changed. If it changes
  panes, test it by adding a task to `eval/golden.sh`, which runs on a private tmux server, and run
  `AG_EVAL_K=1 bash eval/golden.sh`. `save` and `restore` use `~/.agentgrid`, so set `HOME` to a temporary folder in
  that task.
