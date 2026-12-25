import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A small stand-in for tmux's paste buffers. Another agent's inject loads its own buffer right after ours.
const state = vi.hoisted(() => ({
  buffers: [] as Array<{ name: string; text: string }>,
  pasted: [] as Array<{ text: string | undefined; bracketed: boolean }>,
}));

vi.mock("node:child_process", async () => {
  const { readFileSync } = await import("node:fs");
  return {
    execSync: vi.fn(() => ""),
    execFileSync: vi.fn((_cmd: string, args: string[]) => {
      if (args[0] === "display-message") return "@1\n";
      if (args[0] === "list-panes") return "%4|@1|1|main:1.1|Tests";
      const named = args.includes("-b") ? args[args.indexOf("-b") + 1] : undefined;
      if (args[0] === "load-buffer") {
        const text = readFileSync(args[args.length - 1]!, "utf-8");
        state.buffers.push({ name: named ?? "buffer0", text });
        state.buffers.push({ name: "buffer1", text: "another pane's mission" });
      }
      if (args[0] === "paste-buffer") {
        const buffer = named
          ? state.buffers.find((b) => b.name === named)
          : state.buffers[state.buffers.length - 1];
        state.pasted.push({ text: buffer?.text, bracketed: args.includes("-p") });
      }
      return "";
    }),
  };
});

import { cmdInject } from "../commands/send.js";

describe("cmdInject with long text", () => {
  beforeEach(() => {
    vi.stubEnv("TMUX", "/tmp/test,0,0");
    vi.stubEnv("AGENTGRID_RUN_LOG", "/dev/null");
    vi.spyOn(console, "log").mockImplementation(() => {});
    state.buffers = [];
    state.pasted = [];
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("pastes its own text, as one paste, while another inject is running", () => {
    const mission = "Write the tests.\n".repeat(40);
    cmdInject("%4", { message: mission });
    expect(state.pasted).toEqual([{ text: mission, bracketed: true }]);
  });
});
