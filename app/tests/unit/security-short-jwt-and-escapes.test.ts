import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { SecurityScanner } from "../../src/main/security";

const base64url = (value: object): string => Buffer.from(JSON.stringify(value)).toString("base64url");
const SHORT_JWT = [base64url({ alg: "HS256" }), base64url({ id: 62 }), "a".repeat(43)].join(".");
const GITHUB_KEY = "ghp_" + "a".repeat(36);

describe("SecurityScanner keys that \\b does not find", () => {
  const realHome = process.env.HOME;
  let home: string;

  beforeAll(() => {
    home = mkdtempSync(join(tmpdir(), "ag-sec-"));
    process.env.HOME = home;
  });

  afterAll(() => {
    if (realHome === undefined) delete process.env.HOME;
    else process.env.HOME = realHome;
    rmSync(home, { recursive: true, force: true });
  });

  it.each([
    ["a token with the shortest header and payload", "token ", SHORT_JWT, "[JWT]"],
    ["a key after \\n in JSON", '{"keys":"one:\\n', GITHUB_KEY, "[GITHUB_PAT]"],
    ["a key after %3D in a link", "https://example.com/?next=%2Fgo%3Ftoken%3D", GITHUB_KEY, "[GITHUB_PAT]"],
    ["a key after a color code", String.fromCharCode(27) + "[32m", GITHUB_KEY, "[GITHUB_PAT]"],
    ["a key that grep --color marks", String.fromCharCode(27) + "[K", GITHUB_KEY, "[GITHUB_PAT]"],
  ])("flags and redacts %s", (_name, before, key, replacement) => {
    const scanner = new SecurityScanner({ autoRedact: true });
    const result = scanner.scan(`${before}${key} end`);
    expect(result.safe).toBe(false);
    expect(result.redacted).toBe(`${before}${replacement} end`);
    expect(scanner.redact(`${before}${key} end`)).toBe(`${before}${replacement} end`);
  });

  it("leaves a word that only ends like a key's start", () => {
    const text = "task-" + "a".repeat(24) + " disk-" + "b".repeat(24);
    expect(new SecurityScanner().redact(text)).toBe(text);
  });
});
