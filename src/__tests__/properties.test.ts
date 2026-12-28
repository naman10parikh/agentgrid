import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, onTestFinished, vi } from "vitest";
// The app's key cleaner needs only Node, so this suite, which CI runs, can hold it to its rule too.
import { SecurityScanner } from "../../app/src/main/security.js";

// Rules that hold for every input, each tried on many inputs from a seeded generator. A broken rule prints its input.
const RUNS = 1000;

// No test here may start the real CLI.
vi.mock("node:child_process", () => ({ execFileSync: vi.fn(() => "ok") }));

let seed = 1;
const random = (below: number): number => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor((seed / 2 ** 32) * below);
};
const pick = <T>(from: ArrayLike<T>): T => from[random(from.length)] as T;
const char = (...codes: number[]): string => String.fromCharCode(...codes);
const TEXTS = ["", " ", "%1", "fix it", "- fix it", "a;", "$(ls) 'x' \"y\"", "two\nlines", "日本語", "עברית", "👩‍💻🎉"];
TEXTS.push("undefined", "toString", "x".repeat(5000), char(0), char(0xd83d), char(0x2028, 0x2029));
const NOT_TEXT = [undefined, null, true, {}, { text: "hi" }, [], ["hi"]];
const text = (): string => pick(TEXTS) + pick(TEXTS);

interface Tool { name: string; inputSchema: { properties: Record<string, { type: string }>; required?: string[] } }
let onData: (chunk: string) => void = () => {};
const written: string[] = [];

/** Send the server one line, cut in two at any place, and return its answers. */
function send(line: string): Array<{ result?: { isError?: boolean; tools?: Tool[] } }> {
  written.length = 0;
  const cut = random(line.length + 1);
  onData(line.slice(0, cut));
  onData(line.slice(cut) + "\n");
  return written.map((answer) => JSON.parse(answer));
}

beforeAll(async () => {
  vi.spyOn(process.stdin, "setEncoding").mockImplementation(() => process.stdin);
  vi.spyOn(process.stdin, "on").mockImplementation((event, listener) => {
    if (event === "data") onData = listener;
    return process.stdin;
  });
  vi.spyOn(process.stderr, "write").mockImplementation(() => true);
  vi.spyOn(process.stdout, "write").mockImplementation((chunk) => written.push(String(chunk)) > 0);
  await import("../mcp-server.js");
});
afterAll(() => void vi.restoreAllMocks());

describe("MCP server", () => {
  it("gives a request one answer under its id, a notification none, and what it does not know an error", () => {
    const known = ["initialize", "ping", "tools/list"];
    const unknown = ["tools/call", "toString", "__proto__", "notifications/cancelled", "notifications/initialized"];
    for (let run = 0; run < RUNS; run++) {
      const id = pick([0, -1, 1.5, Number.MAX_SAFE_INTEGER, text()]);
      const method = pick([...known, ...unknown, text()]);
      const name = pick(["toString", text(), pick<unknown>(NOT_TEXT)]);
      const params = pick<unknown>([undefined, null, 5, [], {}, { name }, { name, arguments: {} }]);
      const request = JSON.stringify({ jsonrpc: "2.0", id, method, params });
      const notRequests = [null, true, 12, NaN, text(), [], [{ id, method }], { id }, { id, method: 5 }, { id: {}, method }];
      const [line, want] = pick<[string, object | null]>([
        [request, { id, ...(known.includes(method) ? { result: {} } : { error: {} }) }],
        [JSON.stringify({ jsonrpc: "2.0", method, params: pick<unknown>([params, { name: "grid_kill" }]) }), null],
        [JSON.stringify(pick<unknown>(notRequests)), { id: null, error: { code: -32600 } }],
        [request.slice(0, 1 + random(request.length - 1)), { id: null, error: { code: -32700 } }], // cut off
      ]);
      const answers = send(line);
      expect(answers, line).toHaveLength(want ? 1 : 0);
      if (want) expect(answers[0], line).toMatchObject(want);
    }
    expect(execFileSync).not.toHaveBeenCalled();
  });

  it("hands the script the caller's own text, or nothing when an argument is missing or is not text", () => {
    const tools = send('{"id":1,"method":"tools/list"}')[0]?.result?.tools ?? [];
    for (let run = 0; run < RUNS; run++) {
      const { name, inputSchema } = pick(tools.filter((tool) => tool.inputSchema.required));
      const keys = Object.keys(inputSchema.properties).filter((key) => inputSchema.properties[key]?.type === "string");
      const value = (): unknown => (random(5) ? pick([text(), 7]) : pick<unknown>(NOT_TEXT));
      const args = Object.fromEntries(keys.map((key) => [key, value()]));
      const fits = (key: string): boolean =>
        args[key] == null ? !inputSchema.required?.includes(key) : /string|number/.test(typeof args[key]);
      const line = JSON.stringify({ id: 1, method: "tools/call", params: { name, arguments: args } });
      vi.mocked(execFileSync).mockClear();
      const isError = send(line)[0]?.result?.isError;
      const handed = vi.mocked(execFileSync).mock.calls.flatMap((call) => call[1] ?? []);
      if (!keys.every(fits)) expect([handed, isError], line).toEqual([[], true]);
      else if (["pane_send", "grid_broadcast"].includes(name)) expect(handed.at(-1), line).toBe(args["message"]);
    }
  });
});

describe("SecurityScanner", () => {
  it("leaves nothing of a key but perhaps a last dash, and leaves the text around it alone", () => {
    const home = mkdtempSync(join(tmpdir(), "agentgrid-rules-")); // the scanner keeps a log under HOME
    onTestFinished(() => rmSync(home, { recursive: true, force: true }));
    vi.stubEnv("HOME", home);
    const scanner = new SecurityScanner({ autoRedact: true });
    vi.unstubAllEnvs();
    const [CAPITALS, SMALL] = ["ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", "abcdefghijklmnopqrstuvwxyz"];
    const jwt = (part: object): string => `${Buffer.from(JSON.stringify(part)).toString("base64url")}.eyJpZCI6NjJ9.`;
    const KEYS: Array<[starts: string[], from: string, length: number]> = [
      [["sk-", "ghp_", "ghs_", "gho_", "npm_", "github_pat_", "sk_live_", "vlt_", "xoxb-12-"], CAPITALS + SMALL, 36],
      [["sk-proj-", "sk-ant-api03-", "pypi-"], CAPITALS + SMALL + "-_", 95],
      [[jwt({ alg: "HS256" }), jwt({ alg: "HS256", typ: "JWT" })], CAPITALS + SMALL + "-_", 43],
      [["AIza"], CAPITALS + SMALL + "-_", 35], [["glpat-"], CAPITALS + SMALL + "-_", 20], [["AKIA"], CAPITALS, 16],
    ];
    const escapes = ["\\n", "\\u003d", "%3D", char(27) + "[32m", char(27) + "[K"];
    for (let run = 0; run < RUNS; run++) {
      const before = pick(["", "=", '"', "\n", "é", "🎉", ...escapes]);
      const [[starts, from, length], after] = [pick(KEYS), pick(["", " ", '"', "\\n", ".", "é", "🎉"])];
      const line = before + pick(starts) + Array.from({ length }, () => pick(from)).join("") + after;
      const cleaned = run % 2 ? scanner.redact(line) : scanner.scan(line).redacted;
      expect(cleaned?.replace(/\[[A-Z_]+\]-*/, "KEY"), line).toBe(before + "KEY" + after);
    }
  });
});
