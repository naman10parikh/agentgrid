import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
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

describe("MCP lines", () => {
  it("answers under the id with the digits the client wrote", () => {
    for (const id of ["12345678901234567890", "-9007199254740993", "1.50", "7", '"7"']) {
      written.length = 0;
      onData(`{"jsonrpc":"2.0","method":"ping","params":{"id":5,"a":"\\"id\\": 1"},"id":${id}}\n`);
      expect(written).toEqual([`{"id":${id},"jsonrpc":"2.0","result":{}}\n`]);
    }
  });

  it("gives each request one answer, a line that is no request an error with id null, and a notification nothing", () => {
    vi.mocked(execFileSync).mockClear();
    written.length = 0;
    const message = "a" + String.fromCharCode(0x2028, 0x2029) + "b";
    const lines = [
      null,
      12,
      [],
      { jsonrpc: "2.0", id: 1, method: "tools/call" },
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "toString" } },
      { jsonrpc: "2.0", id: 3, method: "toString" },
      { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "pane_send", arguments: { pane: "%1", message } } },
      { jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 4 } },
      { jsonrpc: "2.0", id: 5, method: "tools/list" },
    ];
    onData("not JSON\n" + lines.map((line) => JSON.stringify(line) + "\n").join(""));
    expect(written.map((answer) => JSON.parse(answer)).map(({ id, error }) => [id, error?.code])).toEqual([
      [null, -32700],
      [null, -32600],
      [null, -32600],
      [null, -32600],
      [1, -32602],
      [2, -32602],
      [3, -32601],
      [4, undefined],
      [5, undefined],
    ]);
    expect(vi.mocked(execFileSync).mock.calls.map((c) => c[1])).toEqual([["send", "--", "%1", message]]);
  });
});

describe("MCP arguments", () => {
  it("runs nothing when a needed one is missing or is not text, so no pane is sent the word undefined", () => {
    vi.mocked(execFileSync).mockClear();
    expect(callTool("pane_send", { pane: "%1" })).toBe("ERROR: message is missing");
    expect(callTool("grid_broadcast", { text: "run the tests" })).toBe("ERROR: message is missing");
    expect(callTool("grid_broadcast", { message: { text: "run the tests" } })).toBe("ERROR: message must be text");
    expect(JSON.parse(written[0] ?? "{}").result.isError).toBe(true);
    expect(execFileSync).not.toHaveBeenCalled();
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
    vi.stubEnv("TMUX_PANE", "");
    vi.mocked(execFileSync).mockClear();
    vi.mocked(execFileSync).mockImplementationOnce(() => {
      throw Object.assign(new Error("Command failed"), { stderr: "can't find pane: Builder 1" });
    });
    expect(callTool("pane_rename", { pane: "Builder 1", name: "Tests" })).toContain("ERROR: can't find pane");
    expect(execFileSync).toHaveBeenCalledTimes(1);
    vi.unstubAllEnvs();
  });
});

describe("MCP pane_rename target", () => {
  beforeEach(() => vi.stubEnv("TMUX_PANE", ""));
  afterEach(() => vi.unstubAllEnvs());

  it("takes a bare index from the window the server runs in, not the one on screen", () => {
    vi.stubEnv("TMUX_PANE", "%4");
    vi.mocked(execFileSync).mockClear();
    vi.mocked(execFileSync).mockReturnValueOnce("@2\n");
    callTool("pane_rename", { pane: "5", name: "Tests" });
    expect(vi.mocked(execFileSync).mock.calls.map((c) => c[1]?.[3])).toEqual(["%4", "@2.5"]);
    vi.mocked(execFileSync).mockClear();
    vi.mocked(execFileSync).mockReturnValueOnce("\n");
    expect(callTool("pane_rename", { pane: "5", name: "Tests" })).toContain("ERROR");
    expect(execFileSync).toHaveBeenCalledTimes(1);
  });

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
