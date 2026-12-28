import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { createServer, type Server } from "net";
import { tmpdir } from "os";
import { join } from "path";

type ToolHandler = (args: Record<string, unknown>) => Promise<{ content: Array<{ text: string }> }>;

const tools = vi.hoisted(() => new Map<string, unknown>());

vi.mock("@modelcontextprotocol/sdk/server/mcp.js", () => ({
  McpServer: class {
    tool(...args: unknown[]) {
      tools.set(args[0] as string, args[args.length - 1]);
    }
    async connect() {}
  },
}));
vi.mock("@modelcontextprotocol/sdk/server/stdio.js", () => ({ StdioServerTransport: class {} }));

describe("the MCP server reading an answer split over two chunks", () => {
  const realHome = process.env.HOME;
  let home: string;
  let app: Server;

  beforeEach(() => {
    // The socket path is read from the home folder on import
    home = mkdtempSync(join(tmpdir(), "ag-"));
    process.env.HOME = home;
    vi.resetModules();
  });

  afterEach(() => {
    app.close();
    if (realHome === undefined) delete process.env.HOME;
    else process.env.HOME = realHome;
    rmSync(home, { recursive: true, force: true });
  });

  it("keeps a character whose bytes arrive in two parts", async () => {
    const answer = Buffer.from('{"jsonrpc":"2.0","id":1,"result":{"lines":["│ done"]}}\n');
    const middle = answer.indexOf(Buffer.from("│")) + 1; // Between the first two bytes of the line
    app = createServer((socket) => {
      socket.once("data", () => {
        socket.write(answer.subarray(0, middle));
        setTimeout(() => socket.write(answer.subarray(middle)), 50);
      });
    });
    const socketPath = join(home, "app.sock");
    await new Promise<void>((resolve) => app.listen(socketPath, resolve));
    mkdirSync(join(home, ".agentgrid"));
    writeFileSync(join(home, ".agentgrid", "socket-path"), socketPath);
    await import("../../src/main/mcp-server");

    const paneRead = tools.get("pane_read") as ToolHandler;
    expect((await paneRead({ paneId: "p1", lines: 1 })).content[0].text).toBe("│ done");
  });
});
