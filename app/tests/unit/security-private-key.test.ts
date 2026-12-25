import { describe, it, expect, vi, afterAll } from "vitest";
import { rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-security-pem-${process.pid}-${Date.now()}`);

vi.mock("os", async () => {
  const actual = await vi.importActual<typeof import("os")>("os");
  return { ...actual, homedir: () => TEST_HOME };
});

const { SecurityScanner } = await import("../../src/main/security");

const line = (word: string) => `-----${word} RSA PRIVATE KEY-----`;
const body = "FakeKeyBody".repeat(5);

describe("SecurityScanner private keys", () => {
  afterAll(() => {
    rmSync(TEST_HOME, { recursive: true, force: true });
  });

  it("redacts the key body and keeps the text around it", () => {
    const text = `before\n${line("BEGIN")}\n${body}\n${line("END")}\nafter`;
    const scanner = new SecurityScanner({ autoRedact: true });
    expect(scanner.redact(text)).toBe("before\n[PRIVATE_KEY]\nafter");
    expect(scanner.scan(text).redacted).toBe("before\n[PRIVATE_KEY]\nafter");
  });

  it("redacts the body of a key with no END line", () => {
    expect(new SecurityScanner().redact(`${line("BEGIN")}\n${body}`)).toBe("[PRIVATE_KEY]");
  });
});
