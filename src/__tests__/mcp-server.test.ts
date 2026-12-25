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
