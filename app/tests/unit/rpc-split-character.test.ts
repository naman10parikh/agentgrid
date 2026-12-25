import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "fs";
import { createConnection } from "net";
import { tmpdir } from "os";
import { join } from "path";
import type { RpcServer } from "../../src/main/rpc-server";

describe("RpcServer text split over two chunks", () => {
  const realHome = process.env.HOME;
  let home: string;
  let server: RpcServer | undefined;

  beforeEach(() => {
    // The socket path is read from the home folder on import
    home = mkdtempSync(join(tmpdir(), "ag-"));
    process.env.HOME = home;
    vi.resetModules();
  });

  afterEach(() => {
    server?.stop();
    if (realHome === undefined) delete process.env.HOME;
    else process.env.HOME = realHome;
    rmSync(home, { recursive: true, force: true });
    vi.resetModules();
  });

  it("keeps a character whose bytes arrive in two parts", async () => {
    const { RpcServer: Rpc } = await import("../../src/main/rpc-server");
    const rpc = new Rpc();
    server = rpc;
    let received: unknown;
    rpc.register("test.take", "Keep the text", (p) => {
      received = p.text;
      return true;
    });
    const started = new Promise((resolve) => rpc.once("started", resolve));
    rpc.start();
    await started;

    const message = Buffer.from(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "test.take",
        params: { text: "caf\u00e9" },
      }) + "\n",
    );
    const middle = message.indexOf(0xc3) + 1; // Between the two bytes of the last letter

    await new Promise<void>((resolve, reject) => {
      const client = createConnection(rpc.getSocketPath(), () => {
        client.write(message.subarray(0, middle));
        setTimeout(() => client.write(message.subarray(middle)), 50);
      });
      client.on("data", () => {
        client.end();
        resolve();
      });
      client.on("error", reject);
    });

    expect(received).toBe("caf\u00e9");
  });
});
