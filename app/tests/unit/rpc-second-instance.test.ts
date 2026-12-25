import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "fs";
import { createConnection } from "net";
import { tmpdir } from "os";
import { join } from "path";
import type { RpcServer } from "../../src/main/rpc-server";

function ask(socketPath: string, method: string): Promise<{ result?: unknown }> {
  return new Promise((resolve, reject) => {
    const client = createConnection(socketPath, () => {
      client.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method }) + "\n");
    });
    let data = "";
    client.on("data", (chunk) => {
      data += chunk.toString();
      if (data.includes("\n")) {
        client.end();
        resolve(JSON.parse(data.trim()));
      }
    });
    client.on("error", reject);
  });
}

describe("RpcServer with a second app instance", () => {
  const realHome = process.env.HOME;
  let home: string;
  let servers: RpcServer[] = [];

  beforeEach(() => {
    // The socket path is read from the home folder on import
    home = mkdtempSync(join(tmpdir(), "ag-"));
    process.env.HOME = home;
    vi.resetModules();
  });

  afterEach(() => {
    for (const server of servers) server.stop();
    servers = [];
    if (realHome === undefined) delete process.env.HOME;
    else process.env.HOME = realHome;
    rmSync(home, { recursive: true, force: true });
    vi.resetModules();
  });

  it("leaves the socket with the instance that already runs", async () => {
    const { RpcServer: Rpc } = await import("../../src/main/rpc-server");
    const first = new Rpc();
    const second = new Rpc();
    servers = [first, second];
    first.register("who", "Name of the instance", () => "first");
    second.register("who", "Name of the instance", () => "second");

    const started = new Promise((resolve) => first.once("started", resolve));
    first.start();
    await started;

    second.start();
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect((await ask(first.getSocketPath(), "who")).result).toBe("first");

    second.stop();
    expect((await ask(first.getSocketPath(), "who")).result).toBe("first");
  });
});
