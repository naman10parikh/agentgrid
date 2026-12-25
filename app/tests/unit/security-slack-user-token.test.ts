import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { SecurityScanner } from "../../src/main/security";

describe("SecurityScanner Slack user tokens", () => {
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

  it("redacts the secret last part too", () => {
    const secret = "abcd".repeat(8);
    const token = ["xoxp", "111111111111", "222222222222", "333333333333", secret].join("-");
    expect(new SecurityScanner().redact(`token ${token} end`)).toBe("token [SLACK_TOKEN] end");
  });
});
