import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { SecurityScanner } from "../../src/main/security";

describe("SecurityScanner auto redact", () => {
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

  it("redacts a whole key that holds a phone-like number", () => {
    const token = ["xoxb", "1234567890", "abcd".repeat(6)].join("-");
    const result = new SecurityScanner({ autoRedact: true }).scan(`token ${token} end`);
    expect(result.flags.map((f) => f.category)).toContain("credential-leak");
    expect(result.redacted).toBe("token [SLACK_TOKEN] end");
  });
});
