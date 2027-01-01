# AGENTS.md — agentgrid

> The one set of instructions for every coding agent (Codex, Cursor, OpenCode, Copilot, Gemini CLI, Claude Code) and
> for the people steering them. `CLAUDE.md` and `GEMINI.md` import this file.

## What it does

agentgrid spawns a visible grid of AI coding agents in one command, one agent per tmux pane, and tracks each one:
working, waiting, done or idle. In the CLI, only Claude Code with agentgrid's hooks reports this: other agents always show idle. Its agent employee is **Lattice** ([identity/SOUL.md](identity/SOUL.md)), whose job is
**dispatch**: splitting work across agents, handing out missions and following them to done. Use it when one task
splits into parts that several agents can do side by side.

## Tools and how to call them

**Command line** (`agentgrid`, a bash CLI; the per-pane and harness commands run the TypeScript CLI in `dist/`):

| Command | What it does |
| --- | --- |
| `agentgrid ROWSxCOLS [agent]` | create a grid, e.g. `agentgrid 2x3 claude` (up to 10x10) |
| `agentgrid status --json` | every pane with its status, label and command, as JSON |
| `agentgrid send <pane> "<text>"` | send a prompt to one pane (`%42` or `session:1.3`) |
| `agentgrid inject <pane> --file <f>` | inject a long mission file into one pane |
| `agentgrid read <pane> -n 40` | read a pane's last lines |
| `agentgrid broadcast "<text>"` | send the same line to every pane in the window the command runs in |
| `agentgrid monitor` · `agentgrid dashboard` | `monitor` shows every pane in the window live and runs until Ctrl+C; `dashboard` prints the window once (`dashboard live` refreshes every 2 seconds) |
| `agentgrid save <name>` · `agentgrid restore <name>` | save and restore a grid; conversations return reliably only in Claude Code |
| `agentgrid launch <preset>` · `agentgrid preset list` | start a team layout from `~/.agentgrid/presets` (filled by `install.sh`) |
| `agentgrid kill` | clear the grid back to one pane |
| `agentgrid memory-search "<query>"` | BM25 search over this repository's memory and docs |
| `agentgrid sandbox-run "<command>"` | run a command in an isolated E2B microVM (needs `E2B_API_KEY`) |
| `agentgrid runs` | append-only log of grid, broadcast, kill, send, inject and sandbox-run |
| `agentgrid --help` · `agentgrid --version` | help and version |

**MCP server** (`agentgrid-mcp`, stdio, 15 tools): `grid_create`, `grid_status`, `grid_broadcast`, `grid_kill`,
`grid_equalize`, `grid_dashboard`, `pane_send`, `pane_read`, `pane_rename`, `pane_add`, `pane_inject`, `preset_list`,
`preset_load`, `session_save`, `session_restore`. Start it with
`npx -y -p github:naman10parikh/agentgrid agentgrid-mcp`, or `agentgrid mcp-serve` from a built clone.

Limits to know before you call them:

- Outside tmux, a grid command opens or attaches to a tmux session and drops the command you gave. Run it inside tmux.
- The grid code expects panes to count from 1 (`pane-base-index 1`, which `install.sh` sets).
- `grid_create` takes `model` and `effort` for `claude` only. For another agent, put its own flags in `agent`. On the
  command line, quote the agent with its flags: `agentgrid 2x3 "claude --model opus"`.
- `pane_add` takes `right` or `down`.
- `pane_send`, `pane_read` and `pane_inject` take a pane id (`%42`), a `ref` from `grid_status`, an index in the current
  window, or an exact label. A label in your own window wins over the same label elsewhere. If no pane or several match, they return an error and send nothing.
- `broadcast`, `kill`, `save`, `name` and a pane index act on the window the command runs in, not on the window the person
  is looking at. `NxM`, `setup`, `restore` and `launch` open in the window on screen, and stop when another pane there already
  runs something (`NxM` without an agent goes on: it adds panes and labels every pane "Agent N"). Open an empty window first: `tmux new-window`.
- `broadcast` skips a pane that is in tmux copy mode and names it in its answer.
- `pane_read` returns only what the pane shows on screen, not its scrollback.
- The MCP server runs the first `agentgrid` on your `PATH`. To test a clone, put the clone first on `PATH`.

**Skills** ([skills/](skills/)): `agentgrid` (spawn a grid), `agentgrid-orchestrate` (hand out and track work),
`agentgrid-sessions` (save, restore, presets).

**Sub-agents** ([.claude/agents/](.claude/agents/)): `grid-operator` runs a grid for a plan; `pane-doctor` diagnoses a
stuck pane, read-only.

## Build, test, run (must stay green)

CLI (the npm package, not published yet):

```bash
pnpm install
pnpm build          # tsc → dist/index.js
pnpm test           # vitest, scoped to src/
node dist/index.js --version && node dist/index.js --help   # smoke
pnpm eval           # smoke + surfaces + golden tasks (needs tmux and python3). It uses the dist/ you have, so build first
bash test.sh        # shell checks of the bash script; CI runs them too
```

Desktop app (separate workspace, native node-pty):

```bash
pnpm --dir app install   # its postinstall copies node-pty's prebuilt files
pnpm --dir app test      # vitest unit tests
pnpm --dir app dev       # run the app locally (electron-vite)
pnpm --dir app run pack  # build the packaged app first: some e2e specs open release/mac-arm64/AgentGrid.app
pnpm --dir app test:e2e  # Playwright, with the config in app/tests/
```

## What not to do

- Never add a `tmux select-pane` to code or scripts: it steals the person's focus. Existing calls select pane 1 after
  a grid is built or restored, and `install.sh` binds it to keys the person presses. Leave those alone and do not add
  more. Read with `capture-pane`, drive with
  `send-keys`.
- Never spawn a grid in a hidden or detached session the person cannot see. The one exception is the private tmux
  server that `eval/golden.sh` starts and stops for tests.
- Never pass text from a tool call or a user to a shell string: use argument arrays (`execFileSync`).
- Never count with `((x++))` under `set -e`: bash 4.1 and newer exit when `x` is 0. Use `x=$((x+1))`.
- Never add an agent install command without checking the registry (`npm view`, `brew info`) and adding it, with its
  source, to `install-allowlist.json`; a test fails otherwise.
- Never commit a key, a home path or a run log (`logs/`, `.claude/audit.jsonl`).
- Never merge a change that fails `pnpm test` or `pnpm eval`.

## Directory map (what lives where)

```
src/                  # The CLI — TypeScript, compiled by tsc to dist/
  index.ts            #   commander entry point (`node dist/index.js`). It repeats grid, status, save and others that the
                      #     bash script already does. For those, change the bash script too, or users see no change.
  commands/           #   one file per command group: grid, panes, send, broadcast,
                      #     status, dashboard, monitor, presets, sessions, sound,
                      #     harness, harness-gen, agents, init, misc
  lib/                #   shared helpers: tmux.ts, config.ts, constants.ts,
                      #     agents.ts (agent detection), sound.ts
  mcp-server.ts       #   exposes agentgrid as an MCP tool for external orchestration
  __tests__/          #   vitest unit tests (build-gating)
agentgrid             # THE CLI people run (the `agentgrid` bin): a bash script that does grid, status, broadcast, save,
                      #   restore, add, kill, presets and sounds itself. It hands only send, read, inject, monitor, logs,
                      #   mcp-serve, memory-search, sandbox-run, runs, harness, init and generate to dist/index.js
pane-status.sh        # the hook callback agents invoke to set @pane_status
install.sh            # one-command installer (tmux + hooks + sounds)
app/                  # Electron desktop app — SEPARATE pnpm workspace
  src/main/           #   Electron main process: grid-manager, terminal-manager,
                      #     tmux-helper, signal-watcher, council, task-router, …
  src/renderer/       #   React UI (xterm.js terminals, GridView, DashboardView, …)
  src/preload/        #   contextBridge IPC bridge
  src/shared/         #   types + pricing shared main↔renderer
  packages/shared/    #   IPCChannels types that no code imports; use IPC in src/shared/types.ts
  harnesses/          #   sample YAMLs that only a unit test reads
  tests/unit/         #   vitest unit tests
  tests/e2e/          #   Playwright end-to-end tests, a few against the packaged app
harnesses/            # sample harness definitions (YAML: grid, roles); no command reads them
presets/              # built-in grid presets (JSON)
examples/             # runnable example scripts (dev-sprint.sh, earning-fleet.sh)
eval/                 # run.sh: smoke.sh + surfaces.py (L1) and golden.sh (L2, private tmux, pass^3)
skills/               # the three agentgrid skills (SKILL.md each), shipped in the plugin
hooks/hooks.json      # the plugin's hooks: color each pane by its agent's status
scripts/improve.mjs   # one turn of the nightly self-improvement loop (writes a proposal)
docs/                 # all reference + architecture + launch docs (see brain MOC)
Formula/              # Homebrew formula for the CLI, not published (the app's is in app/homebrew/)
identity/             # harness identity: SOUL / MEMORY / BRAND / HEARTBEAT
memory/               # harness long-term memory (MEMORY, LEARNINGS, daily, topics)
brain/                # the company-brain knowledge graph (MOC + ORG_CONTEXT/MEMORY)
.claude/              # the harness for work on this repo: settings.json, hooks/, rules/, skills/, agents/
```

## The harness (`.claude/`)

- **Rules** (`.claude/rules/`): `core.md` loads in every chat. The others, except `steps/`, load only for the files named in their `paths:`.
- **Skills** (`.claude/skills/`): for work on this repository. The product's own three are in `skills/`.
- **Hooks** (`.claude/hooks/`, wired in `.claude/settings.json`): session context, an audit log, and two guards that
  refuse dangerous commands and access to secrets.
- Smaller models: to load `.claude/rules/steps/`, set `claudeMdExcludes` to `[]` in `.claude/settings.json`. Check that the file is still valid JSON, because it also turns on the guards. Do not commit that change.

**Sub-agents** (`.claude/agents/`). Use the right one; sub-agents research and review, the parent implements.

| Sub-agent              | Use it for                                              |
| ---------------------- | ------------------------------------------------------- |
| `grid-operator`        | running a live grid for a plan: spawn, name, send, track |
| `pane-doctor`          | diagnosing a stuck, waiting or crashed pane (read-only)  |
| `security-reviewer`    | auditing tmux command construction / IPC / hook scripts |
| `performance-analyzer` | terminal-throughput / render perf in the app            |

## Working conventions

- **Spotify-queue rule:** a follow-up bug discovered while editing a surface goes back to the worker that owns that surface (CLI command files vs app main/renderer modules), not a cold broadcast.
- **Test before signal:** `pnpm build`, `pnpm test` and `pnpm eval` must pass before a change is "done". The app has its own gate (`pnpm --dir app test`). CI does not run it, so run it yourself after any change in `app/`.
- **What the tests miss:** `pnpm test` runs the TypeScript copies, and some bash commands against a stand-in for tmux. Only `pnpm eval` runs a CLI grid in a real tmux. It runs the bash grid, status, name, save, broadcast and kill there, but not `restore`, `add` or `launch`: if you change one, add a task to `eval/golden.sh`. The golden tasks use `sh` in place of a real agent, so a pass does not show that a prompt or skill helps a model.
- **One source of truth:** IPC channels belong in `IPC` in `app/src/shared/types.ts`, which main and preload use. No code imports `IPCChannels`. The CLI's agent list lives in two places that must match: `src/lib/constants.ts`, and `KNOWN_AGENTS` plus the install functions in the bash script `agentgrid`. A test compares the install commands, but not `KNOWN_AGENTS`.
- **Cross-repo hygiene (public repo):** no `/Users/...` paths, no internal project names, no personal data in committed docs.

## Commit grammar

Conventional commits, scoped to the surface touched:

- `feat(cli): …` · `fix(cli): …` — the `agentgrid` command (the bash script and `src/`)
- `feat(app): …` · `fix(app): …` — the Electron desktop app (`app/`)
- `feat(harness): …` — a bundled harness YAML (`harnesses/` or `app/harnesses/`)
- `feat(preset): …` — a built-in preset (`presets/`)
- `docs: …` — documentation / brain graph
- `test: …` · `chore: …` · `refactor: …`

This keeps history snap-back-able at three granularities: a single skill/preset, a feature, or the whole repo.

## Quality bar

- Strict TypeScript (no `any`, named exports, files < 400 lines).
- New commands need a `--help` and a test. Never run a bash command with `--help` to learn it: inside tmux, `agentgrid kill --help` clears the grid and `agentgrid broadcast --help` types `--help` into every pane. Use `agentgrid --help`.
- Status colors are part of the UX contract: ⚡ WORKING (blue) · ⏳ WAITING (yellow) · ✅ DONE (green).
- Test as a user before claiming done — for the app, that means launching it, not just compiling.
