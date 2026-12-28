import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { SecurityScanner } from "../../src/main/security";

describe("SecurityScanner keys that end in a dash", () => {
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
    ["AIza" + "a".repeat(34) + "-", "[GOOGLE_KEY]"],
    [["SG", "a".repeat(22), "b".repeat(42) + "-"].join("."), "[SENDGRID_KEY]"],
    ["glpat-" + "a".repeat(19) + "-", "[GITLAB_PAT]"],
  ])("flags and redacts %s", (key, replacement) => {
    const scanner = new SecurityScanner();
    expect(scanner.scan(`key ${key} end`).safe).toBe(false);
    expect(scanner.redact(`key ${key} end`)).toBe(`key ${replacement} end`);
    expect(scanner.redact(key)).toBe(replacement);
  });
});
