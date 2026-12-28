import { describe, it, expect, vi, beforeEach, afterEach, afterAll } from "vitest";
import { rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createConnection } from "net";

// Its own home folder: an open app holds the real socket. Short, as a socket path has a length limit
const TEST_HOME = join(tmpdir(), `ag-rpc-${process.pid}`);

vi.mock("os", async () => {
  const actual = await vi.importActual<typeof import("os")>("os");
  return { ...actual, homedir: () => TEST_HOME };
});

const { RpcServer } = await import("../../src/main/rpc-server");

describe("RpcServer", () => {
  let server: InstanceType<typeof RpcServer>;

  beforeEach(() => {
    server = new RpcServer();
  });

  afterEach(() => {
    server.stop();
  });

  afterAll(() => {
    rmSync(TEST_HOME, { recursive: true, force: true });
  });

  describe("register", () => {
    it("registers a method", () => {
      server.register("test.echo", "Echo input", (p) => p);
      // No error means success
    });
  });

  describe("start/stop", () => {
    it("starts without error", () => {
      expect(() => server.start()).not.toThrow();
    });

    it("stops without error", () => {
      server.start();
      expect(() => server.stop()).not.toThrow();
    });

    it("can restart after stop", () => {
      server.start();
      server.stop();
      expect(() => server.start()).not.toThrow();
    });
  });

  describe("built-in methods", () => {
    it("has rpc.discover and ping by default", (ctx) => {
      return new Promise<void>((resolve, reject) => {
        server.start();
        server.on("started", (socketPath: string) => {
          const client = createConnection(socketPath, () => {
            // Send discover request
            client.write(
              JSON.stringify({
                jsonrpc: "2.0",
                id: 1,
                method: "rpc.discover",
              }) + "\n",
            );
          });

          let data = "";
          client.on("data", (chunk) => {
            data += chunk.toString();
            if (data.includes("\n")) {
              const response = JSON.parse(data.trim());
              try {
                expect(response.jsonrpc).toBe("2.0");
                expect(response.id).toBe(1);
                expect(Array.isArray(response.result)).toBe(true);
                const methods = response.result.map((m: { method: string }) => m.method);
                expect(methods).toContain("rpc.discover");
                expect(methods).toContain("ping");
                client.end();
                resolve();
              } catch (e) {
                client.end();
                reject(e);
              }
            }
          });

          client.on("error", reject);
          // Timeout
          setTimeout(() => {
            client.end();
            reject(new Error("Timeout"));
          }, 3000);
        });
      });
    });

    it("responds to ping", () => {
      return new Promise<void>((resolve, reject) => {
        server.start();
        server.on("started", (socketPath: string) => {
          const client = createConnection(socketPath, () => {
            client.write(
              JSON.stringify({
                jsonrpc: "2.0",
                id: 2,
                method: "ping",
              }) + "\n",
            );
          });

          let data = "";
          client.on("data", (chunk) => {
            data += chunk.toString();
            if (data.includes("\n")) {
              const response = JSON.parse(data.trim());
              try {
                expect(response.result).toEqual({ pong: true });
                client.end();
                resolve();
              } catch (e) {
                client.end();
                reject(e);
              }
            }
          });

          client.on("error", reject);
          setTimeout(() => {
            client.end();
            reject(new Error("Timeout"));
          }, 3000);
        });
      });
    });
  });

  describe("error handling", () => {
    it("returns error for unknown method", () => {
      return new Promise<void>((resolve, reject) => {
        server.start();
        server.on("started", (socketPath: string) => {
          const client = createConnection(socketPath, () => {
            client.write(
              JSON.stringify({
                jsonrpc: "2.0",
                id: 3,
                method: "nonexistent",
              }) + "\n",
            );
          });

          let data = "";
          client.on("data", (chunk) => {
            data += chunk.toString();
            if (data.includes("\n")) {
              const response = JSON.parse(data.trim());
              try {
                expect(response.error).toBeDefined();
                expect(response.error.code).toBe(-32601);
                client.end();
                resolve();
              } catch (e) {
                client.end();
                reject(e);
              }
            }
          });

          client.on("error", reject);
          setTimeout(() => {
            client.end();
            reject(new Error("Timeout"));
          }, 3000);
        });
      });
    });
  });

  describe("custom methods", () => {
    it("calls registered handler", () => {
      return new Promise<void>((resolve, reject) => {
        server.register("test.add", "Add two numbers", (p) => {
          return (p.a as number) + (p.b as number);
        });
        server.start();
        server.on("started", (socketPath: string) => {
          const client = createConnection(socketPath, () => {
            client.write(
              JSON.stringify({
                jsonrpc: "2.0",
                id: 4,
                method: "test.add",
                params: { a: 3, b: 7 },
              }) + "\n",
            );
          });

          let data = "";
          client.on("data", (chunk) => {
            data += chunk.toString();
            if (data.includes("\n")) {
              const response = JSON.parse(data.trim());
              try {
                expect(response.result).toBe(10);
                client.end();
                resolve();
              } catch (e) {
                client.end();
                reject(e);
              }
            }
          });

          client.on("error", reject);
          setTimeout(() => {
            client.end();
            reject(new Error("Timeout"));
          }, 3000);
        });
      });
    });
  });

  describe("getSocketPath", () => {
    it("returns the socket path", () => {
      const path = server.getSocketPath();
      expect(path).toContain(".agentgrid");
      expect(path).toContain("ipc.sock");
    });
  });

  describe("invalid JSON", () => {
    it("returns parse error for malformed JSON", () => {
      return new Promise<void>((resolve, reject) => {
        server.start();
        server.on("started", (socketPath: string) => {
          const client = createConnection(socketPath, () => {
            client.write("this is not json\n");
          });

          let data = "";
          client.on("data", (chunk) => {
            data += chunk.toString();
            if (data.includes("\n")) {
              const response = JSON.parse(data.trim());
              try {
                expect(response.error).toBeDefined();
                expect(response.error.code).toBe(-32700);
                client.end();
                resolve();
              } catch (e) {
                client.end();
                reject(e);
              }
            }
          });

          client.on("error", reject);
          setTimeout(() => {
            client.end();
            reject(new Error("Timeout"));
          }, 3000);
        });
      });
    });
  });

  describe("lines that are no request", () => {
    it("answers null, 12 and [] with -32600 and id null, a notification not at all, and goes on", async () => {
      const started = new Promise<string>((resolve) => server.once("started", resolve));
      server.start();
      const client = createConnection(await started);
      const answers = await new Promise<Array<{ id: unknown; error?: { code: number } }>>((resolve, reject) => {
        let data = "";
        client.on("data", (chunk) => {
          data += chunk.toString();
          const lines = data.trim().split("\n").map((line) => JSON.parse(line));
          if (lines.some((answer) => answer.id === 7)) resolve(lines);
        });
        client.on("error", reject);
        client.write('null\n12\n[]\n{"jsonrpc":"2.0","method":"ping"}\n{"jsonrpc":"2.0","id":7,"method":"ping"}\n');
      }).finally(() => client.end());
      expect(answers.map(({ id, error }) => [id, error?.code])).toEqual([
        [null, -32600],
        [null, -32600],
        [null, -32600],
        [7, undefined],
      ]);
    });
  });

  describe("async handlers", () => {
    it("supports async method handlers", () => {
      return new Promise<void>((resolve, reject) => {
        server.register("test.async", "Async handler", async (p) => {
          await new Promise((r) => setTimeout(r, 10));
          return { delayed: true, input: p.value };
        });
        server.start();
        server.on("started", (socketPath: string) => {
          const client = createConnection(socketPath, () => {
            client.write(
              JSON.stringify({
                jsonrpc: "2.0",
                id: 10,
                method: "test.async",
                params: { value: 42 },
              }) + "\n",
            );
          });

          let data = "";
          client.on("data", (chunk) => {
            data += chunk.toString();
            if (data.includes("\n")) {
              const response = JSON.parse(data.trim());
              try {
                expect(response.result).toEqual({ delayed: true, input: 42 });
                client.end();
                resolve();
              } catch (e) {
                client.end();
                reject(e);
              }
            }
          });

          client.on("error", reject);
          setTimeout(() => {
            client.end();
            reject(new Error("Timeout"));
          }, 5000);
        });
      });
    });
  });

  describe("concurrent connections", () => {
    it("handles 5 simultaneous clients", () => {
      return new Promise<void>((resolve, reject) => {
        server.register("test.echo", "Echo", (p) => p);
        server.start();
        server.on("started", (socketPath: string) => {
          let completed = 0;
          const total = 5;

          for (let i = 0; i < total; i++) {
            const client = createConnection(socketPath, () => {
              client.write(
                JSON.stringify({
                  jsonrpc: "2.0",
                  id: i,
                  method: "test.echo",
                  params: { clientId: i },
                }) + "\n",
              );
            });

            let data = "";
            client.on("data", (chunk) => {
              data += chunk.toString();
              if (data.includes("\n")) {
                const response = JSON.parse(data.trim());
                try {
                  expect(response.result.clientId).toBe(i);
                  client.end();
                  completed++;
                  if (completed === total) resolve();
                } catch (e) {
                  client.end();
                  reject(e);
                }
              }
            });

            client.on("error", reject);
          }

          setTimeout(() => reject(new Error("Timeout")), 5000);
        });
      });
    });
  });
});
