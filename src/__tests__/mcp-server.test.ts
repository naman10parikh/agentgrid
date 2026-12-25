import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { execFileSync } from "node:child_process";

// No test here may start the real CLI.
vi.mock("node:child_process", () => ({
  execFileSync: vi.fn(() => "ok"),
}));

let onData: (chunk: string) => void = () => {};
const written: string[] = [];

/** Call one MCP tool over the server's stdin handler and return the text it answers with. */
function callTool(name: string, args: Record<string, unknown>): string {
  written.length = 0;
  const request = { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } };
  onData(JSON.stringify(request) + "\n");
  return JSON.parse(written[0] ?? "{}").result.content[0].text;
}

beforeAll(async () => {
  vi.spyOn(process.stdin, "setEncoding").mockImplementation(() => process.stdin);
  vi.spyOn(process.stdin, "on").mockImplementation((event, listener) => {
    if (event === "data") onData = listener;
    return process.stdin;
  });
  vi.spyOn(process.stderr, "write").mockImplementation(() => true);
  vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
    written.push(String(chunk));
    return true;
  });
  await import("../mcp-server.js");
});

afterAll(() => {
  vi.restoreAllMocks();
});

describe("MCP failed calls", () => {
  it("marks a failed command as an error, but not a pane whose screen says ERROR", () => {
    vi.mocked(execFileSync).mockImplementationOnce(() => {
      throw Object.assign(new Error("Command failed"), { stderr: "No pane matches" });
    });
    expect(callTool("pane_send", { pane: "%99", message: "hello" })).toContain("ERROR: No pane matches");
    expect(JSON.parse(written[0] ?? "{}").result.isError).toBe(true);

    vi.mocked(execFileSync).mockReturnValueOnce("ERROR: the build broke");
    callTool("pane_read", { pane: "%1" });
    expect(JSON.parse(written[0] ?? "{}").result.isError).toBeUndefined();
  });
});

describe("MCP session_save", () => {
  it("makes a name when none is given, so an unnamed save does not replace the last one", () => {
    vi.mocked(execFileSync).mockClear();
    callTool("session_save", {});
    callTool("session_save", { name: "my-team" });
    const calls = vi.mocked(execFileSync).mock.calls.map((c) => c[1]);
    expect(calls[0]).toEqual(["save", expect.stringMatching(/^session-[\dTZ-]+$/)]);
    expect(calls[1]).toEqual(["save", "my-team"]);
  });
});

describe("MCP session names", () => {
  it("refuses a name that breaks out of the script's Python or its sessions folder", () => {
    vi.mocked(execFileSync).mockClear();
    for (const name of ["Bob's grid", "../config", 'x" + y + "', "{x}"]) {
      expect(callTool("session_save", { name })).toContain("ERROR: a session name");
      expect(callTool("session_restore", { name })).toContain("ERROR: a session name");
    }
    expect(execFileSync).not.toHaveBeenCalled();
  });
});

describe("MCP grid_create", () => {
  beforeEach(() => {
    vi.mocked(execFileSync).mockClear();
  });

  it("puts model and effort inside the one agent argument the bash script reads", () => {
    callTool("grid_create", { size: "2x3", model: "opus", effort: "high" });
    expect(vi.mocked(execFileSync).mock.calls[0]?.[1]).toEqual([
      "grid",
      "2x3",
      "claude --model 'opus' --effort high",
    ]);
  });

  it("leaves the agent alone when no model or effort is given", () => {
    callTool("grid_create", { size: "2x2", agent: "codex" });
    expect(vi.mocked(execFileSync).mock.calls[0]?.[1]).toEqual(["grid", "2x2", "codex"]);
  });

  it("refuses a model or effort that could run in the panes' shells", () => {
    expect(callTool("grid_create", { size: "1x1", model: "opus'; ls" })).toContain("ERROR");
    expect(callTool("grid_create", { size: "1x1", effort: "high; ls" })).toContain("ERROR");
    expect(execFileSync).not.toHaveBeenCalled();
  });

  it("says so when model is given for an agent other than claude", () => {
    expect(callTool("grid_create", { size: "1x1", agent: "codex", model: "opus" })).toContain("only with claude");
    expect(execFileSync).not.toHaveBeenCalled();
  });
});

describe("MCP pane_rename", () => {
  it("reports a pane it cannot find and renames no other pane", () => {
    vi.mocked(execFileSync).mockClear();
    vi.mocked(execFileSync).mockImplementationOnce(() => {
      throw Object.assign(new Error("Command failed"), { stderr: "can't find pane: Builder 1" });
    });
    expect(callTool("pane_rename", { pane: "Builder 1", name: "Tests" })).toContain("ERROR: can't find pane");
    expect(execFileSync).toHaveBeenCalledTimes(1);
  });
});

describe("MCP pane_rename target", () => {
  it("lets a bare index mean only a pane of this window, and refuses an empty pane", () => {
    vi.mocked(execFileSync).mockClear();
    expect(callTool("pane_rename", { pane: "", name: "Tests" })).toContain("ERROR");
    expect(execFileSync).not.toHaveBeenCalled();
    for (const pane of ["5", "%5", "work:1.5"]) callTool("pane_rename", { pane, name: "Tests" });
    expect(vi.mocked(execFileSync).mock.calls.map((c) => c[1]?.[3])).toEqual([":.5", "%5", "work:1.5"]);
  });
});

describe("MCP pane_send", () => {
  it("passes a message that starts with a dash as text, not as an option", () => {
    vi.mocked(execFileSync).mockClear();
    callTool("pane_send", { pane: "%3", message: "- fix it" });
    expect(vi.mocked(execFileSync).mock.calls[0]?.[1]).toEqual(["send", "--", "%3", "- fix it"]);
  });
});

describe("MCP pane_add", () => {
  beforeEach(() => {
    vi.mocked(execFileSync).mockClear();
  });

  it("sends the script's word, down, for down and for the older below", () => {
    callTool("pane_add", { direction: "down" });
    callTool("pane_add", { direction: "below" });
    expect(vi.mocked(execFileSync).mock.calls.map((c) => c[1])).toEqual([
      ["add", "down", "claude"],
      ["add", "down", "claude"],
    ]);
  });
});
