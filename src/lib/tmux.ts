import { execSync, execFileSync } from "node:child_process";

export interface PaneInfo {
  paneId: string;
  paneIndex: number;
  label: string;
  command: string;
  directory: string;
  status: string;
  panePid: number;
}

export function isTmuxAvailable(): boolean {
  try {
    execFileSync("which", ["tmux"], { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

export function isInsideTmux(): boolean {
  return !!process.env["TMUX"];
}

export function ensureTmux(): void {
  if (!isTmuxAvailable()) {
    const platform = process.platform;
    console.error("[agentgrid] tmux is required but not installed.");
    if (platform === "darwin") {
      console.error("  Install: brew install tmux");
    } else {
      console.error("  Install: sudo apt install tmux (or dnf/pacman)");
    }
    process.exit(1);
  }
}

export function ensureInsideTmux(sessionName: string): void {
  if (isInsideTmux()) return;
  ensureTmux();
  try {
    execSync(`tmux has-session -t "${sessionName}" 2>/dev/null`);
    // Session exists, attach
    process.stdout.write(`[agentgrid] Attaching to: ${sessionName}\n`);
    execSync(`tmux attach-session -t "${sessionName}"`, { stdio: "inherit" });
  } catch {
    // Create new session
    process.stdout.write(`[agentgrid] Creating: ${sessionName}\n`);
    execSync(`tmux new-session -s "${sessionName}"`, { stdio: "inherit" });
  }
  process.exit(0);
}

export function tmuxRun(args: string[]): string {
  try {
    return execFileSync("tmux", args, {
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    }).trim();
  } catch {
    return "";
  }
}

export function tmuxRunRaw(cmd: string): string {
  try {
    return execSync(`tmux ${cmd}`, {
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    }).trim();
  } catch {
    return "";
  }
}

/** The pane this command runs in, for -t. Without -t, tmux takes the window the person is looking at. */
export function ownPane(): string {
  return process.env["TMUX_PANE"] ?? "";
}

/** The window this command runs in. "" when tmux no longer knows its pane. */
export function getCurrentWindowId(): string {
  return tmuxRun(["display-message", "-p", "-t", ownPane(), "#{window_id}"]);
}

/** The same, for a command that changes panes: it stops when it cannot tell, since an empty -t is the window on screen. */
export function ownWindowOrExit(): string {
  const id = getCurrentWindowId();
  if (id) return id;
  console.error("[agentgrid] Nothing done: could not tell which window this command runs in");
  process.exit(1);
}

/** The window on screen, where a new grid opens. With `mustBeFree` it stops when another pane there already runs something:
 *  the grid types into every pane, and the text and the Enter would go to that agent. */
export function windowOnScreen(mustBeFree: boolean): string {
  const id = tmuxRun(["display-message", "-p", "#{window_id}"]);
  const busy = mustBeFree ? listPanes(id).filter((p) => p.paneId !== ownPane() && normalizeAgentName(p.command) !== "shell") : [];
  if (busy.length === 0) return id;
  console.error(`[agentgrid] Nothing started: the window on screen already runs ${busy.map((p) => `${p.paneId} ${p.command}`).join(", ")}. Open an empty one first: tmux new-window`);
  process.exit(1);
}

export function getSessionName(): string {
  return tmuxRun(["display-message", "-p", "#{session_name}"]);
}

export function listPanes(windowId = getCurrentWindowId()): PaneInfo[] {
  const target = windowId ? `-t ${windowId}` : "";
  const format =
    "#{pane_id}|#{pane_index}|#{@pane_label}|#{pane_current_command}|#{pane_current_path}|#{@pane_status}|#{pane_pid}";
  const raw = tmuxRunRaw(`list-panes ${target} -F '${format}'`);
  if (!raw) return [];

  return raw
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      // A label may hold "|", so the four fields after it are read from the end.
      const [paneId, idx, ...rest] = line.split("|");
      const [command, directory, status, pid] = rest.splice(-4);
      const label = rest.join("|");
      return {
        paneId: paneId ?? "",
        paneIndex: parseInt(idx ?? "0", 10),
        label: label || `Pane ${idx}`,
        command: command ?? "",
        directory: directory ?? "",
        status: status ?? "",
        panePid: parseInt(pid ?? "0", 10),
      };
    });
}

export function listAllPanes(): PaneInfo[] {
  const format =
    "#{session_name}:#{window_index}.#{pane_index}|#{pane_index}|#{@pane_label}|#{pane_current_command}|#{pane_current_path}|#{@pane_status}|#{pane_pid}";
  const raw = tmuxRunRaw(`list-panes -a -F '${format}'`);
  if (!raw) return [];

  return raw
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [paneId, idx, ...rest] = line.split("|");
      const [command, directory, status, pid] = rest.splice(-4);
      const label = rest.join("|");
      return {
        paneId: paneId ?? "",
        paneIndex: parseInt(idx ?? "0", 10),
        label: label || "(unnamed)",
        command: command ?? "",
        directory: directory ?? "",
        status: status ?? "",
        panePid: parseInt(pid ?? "0", 10),
      };
    });
}

export function getPaneCount(windowId = getCurrentWindowId()): number {
  const target = windowId ? `-t ${windowId}` : "";
  const raw = tmuxRunRaw(`list-panes ${target}`);
  return raw ? raw.split("\n").filter(Boolean).length : 0;
}

/** Type text into a pane as written, then press Enter if asked. False when tmux refused it. */
export function sendKeys(target: string, keys: string, enter = false): boolean {
  // -l: "Escape" is a word here, not a key. A last ";" would end the tmux command unless escaped.
  const text = keys.replace(/;$/, "\\;");
  const buffer = `agentgrid-send-${process.pid}`;
  // Typed, each line break would act as Enter in a shell or Aider: text with several lines goes in as one paste.
  const args = !keys
    ? []
    : keys.includes("\n")
      ? ["set-buffer", "-b", buffer, "--", text, ";", "paste-buffer", "-d", "-p", "-b", buffer, "-t", target]
      : ["send-keys", "-t", target, "-l", "--", text];
  if (enter) {
    if (keys) args.push(";");
    args.push("send-keys", "-t", target, "Enter");
  }
  if (args.length === 0) return true;
  try {
    execFileSync("tmux", args, { stdio: ["pipe", "pipe", "pipe"] });
    return true;
  } catch {
    return false;
  }
}

export function setPaneOption(
  target: string,
  key: string,
  value: string,
): void {
  tmuxRun(["set-option", "-p", "-t", target, key, value]);
}

export function splitWindow(target: string, vertical = false): void {
  const flag = vertical ? "-v" : "-h";
  tmuxRun(["split-window", flag, "-t", target]);
}

export function selectLayout(target: string, layout: string): void {
  tmuxRun(["select-layout", "-t", target, layout]);
}

export function selectPane(target: string): void {
  tmuxRun(["select-pane", "-t", target]);
}

export function capturePaneOutput(target: string): string {
  return tmuxRun(["capture-pane", "-p", "-t", target]);
}

/**
 * The pane id (%42) for a pane id, a ref (session:1.3), an index in the current window, or a label.
 * Only exact matches count, so text never reaches a pane nobody named. Throws when no pane or several panes match.
 * "Current" is the window this command runs in. Without -t, tmux takes the window the person is looking at.
 */
export function resolvePane(target: string): string {
  const format =
    "#{pane_id}|#{window_id}|#{pane_index}|#{session_name}:#{window_index}.#{pane_index}|#{@pane_label}";
  const windowId = getCurrentWindowId();
  const panes = tmuxRun(["list-panes", "-a", "-F", format])
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [id = "", window = "", index = "", ref = "", ...label] =
        line.split("|");
      return { id, index, ref, label: label.join("|"), here: window === windowId };
    });

  // ":.3" is tmux's own way to write pane 3 of the current window.
  const index = target.replace(/^:\./, "");
  const exact =
    panes.find((p) => p.id === target || p.ref === target) ??
    panes.find((p) => p.here && p.index === index);
  if (exact) return exact.id;

  const named = panes.filter((p) => p.label !== "" && p.label === target);
  const namedHere = named.filter((p) => p.here);
  const ids = [
    ...new Set((namedHere.length > 0 ? namedHere : named).map((p) => p.id)),
  ];
  if (ids.length === 1) return ids[0]!;
  throw new Error(
    ids.length > 1
      ? `Several panes are named "${target}". Use a pane id: ${ids.join(", ")}`
      : `No pane matches "${target}". List them with: agentgrid status --json`,
  );
}

export function normalizeAgentName(raw: string): string {
  if (/^\d+\.\d+/.test(raw)) return "claude";
  const map: Record<string, string> = {
    bash: "shell",
    zsh: "shell",
    fish: "shell",
    sh: "shell",
    dash: "shell",
    node: "agent",
  };
  if (map[raw]) return map[raw];
  for (const agent of [
    "codex",
    "gemini",
    "aider",
    "goose",
    "opencode",
    "hermes",
    "cline",
    "copilot",
  ]) {
    if (raw.startsWith(agent)) return agent;
  }
  if (raw.startsWith("python")) return "aider";
  return raw;
}
