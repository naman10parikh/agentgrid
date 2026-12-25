import { describe, it, expect, vi, afterAll } from "vitest";
import { rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-security-openai-${process.pid}-${Date.now()}`);

vi.mock("os", async () => {
  const actual = await vi.importActual<typeof import("os")>("os");
  return { ...actual, homedir: () => TEST_HOME };
});

const { SecurityScanner } = await import("../../src/main/security");

describe("SecurityScanner OpenAI keys", () => {
  afterAll(() => {
    rmSync(TEST_HOME, { recursive: true, force: true });
  });

  it.each(["sk-", "sk-proj-", "sk-svcacct-", "sk-admin-"])("flags and redacts a %s key", (prefix) => {
    const key = prefix + (prefix === "sk-" ? "Ab1c" : "Ab1_").repeat(20);
    const scanner = new SecurityScanner();
    const result = scanner.scan(`KEY=${key}`);
    expect(result.safe).toBe(false);
    expect(result.flags.map((f) => f.pattern)).toContain("openai-key");
    expect(scanner.redact(`KEY=${key}`)).toBe("KEY=[OPENAI_KEY]");
  });
});
