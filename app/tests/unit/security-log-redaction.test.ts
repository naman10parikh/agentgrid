import { describe, it, expect, vi, afterEach } from "vitest";
import { rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

const TEST_HOME = join(tmpdir(), `agentgrid-security-log-${process.pid}-${Date.now()}`);

vi.mock("os", async () => {
  const actual = await vi.importActual<typeof import("os")>("os");
  return { ...actual, homedir: () => TEST_HOME };
});

const { SecurityScanner } = await import("../../src/main/security");

describe("SecurityScanner log", () => {
  afterEach(() => {
    rmSync(TEST_HOME, { recursive: true, force: true });
  });

  it("records a leaked key without writing the key to disk", () => {
    const token = "ghp_" + "a".repeat(36);
    const scanner = new SecurityScanner();
    expect(scanner.scan(`export TOKEN=${token}`, "pane-1").safe).toBe(false);
    const log = scanner.getLog().join("\n");
    expect(log).toContain("credential-leak | github-pat | pane=pane-1");
    expect(log).toContain("[GITHUB_PAT]");
    expect(log).not.toContain(token);
  });

  it("does not write part of a key that the 120 character limit cuts", () => {
    const scanner = new SecurityScanner();
    scanner.scan("x".repeat(80) + " ghp_" + "a".repeat(36));
    expect(scanner.getLog().join("\n")).not.toContain("ghp_");
  });

  it("does not write the end of a key that holds a number like a phone number", () => {
    const secret = "a".repeat(24);
    const scanner = new SecurityScanner();
    scanner.scan(`TOKEN=${["xoxb", "1234567890", "1234567890123", secret].join("-")}`);
    const log = scanner.getLog().join("\n");
    expect(log).toContain("[SLACK_TOKEN]");
    expect(log).not.toContain(secret);
  });
});
