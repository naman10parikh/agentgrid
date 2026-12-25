import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A small stand-in for tmux: it splits its arguments into commands at ";" and knows key names, as tmux does.
const state = vi.hoisted(() => ({ typed: [] as string[], refuse: false }));

vi.mock("node:child_process", () => ({
  execSync: vi.fn(() => ""),
  execFileSync: vi.fn((_cmd: string, args: string[]) => {
    if (args[0] === "display-message") return "@1\n";
    if (args[0] === "list-panes") return "%4|@1|1|main:1.1|Tests";
    if (state.refuse) throw new Error("command too long");

    const commands: string[][] = [[]];
    for (const arg of args) {
      const current = commands[commands.length - 1]!;
      if (arg.endsWith("\\;")) current.push(arg.slice(0, -2) + ";");
      else if (arg.endsWith(";")) {
        if (arg.length > 1) current.push(arg.slice(0, -1));
        commands.push([]);
      } else current.push(arg);
    }
    for (const command of commands) {
      if (command.length > 0 && command[0] !== "send-keys") {
        throw new Error(`unknown command: ${command[0]}`);
      }
    }
    for (const command of commands) {
      const literal = command[3] === "-l";
      for (const key of command.slice(literal ? 5 : 3)) {
        const isKey = !literal && ["Enter", "Escape"].includes(key);
        state.typed.push(isKey ? `<${key}>` : key);
      }
    }
    return "";
  }),
}));

import { cmdSend } from "../commands/send.js";

describe("cmdSend types the message as written", () => {
  beforeEach(() => {
    vi.stubEnv("TMUX", "/tmp/test,0,0");
    vi.stubEnv("AGENTGRID_RUN_LOG", "/dev/null");
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    state.typed = [];
    state.refuse = false;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("types a message that ends in a semicolon", () => {
    cmdSend("%4", "npm test;");
    expect(state.typed).toEqual(["npm test;", "<Enter>"]);
  });

  it("types a key name as a word", () => {
    cmdSend("%4", "Escape");
    expect(state.typed).toEqual(["Escape", "<Enter>"]);
  });

  it("exits 1 when tmux refuses the message", () => {
    state.refuse = true;
    const exit = vi.spyOn(process, "exit").mockImplementation(() => {
      throw new Error("exit");
    });
    expect(() => cmdSend("%4", "hello")).toThrow("exit");
    expect(exit).toHaveBeenCalledWith(1);
  });
});
