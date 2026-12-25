import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { SecurityScanner } from "../../src/main/security";

describe("SecurityScanner GitHub fine-grained tokens", () => {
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

  it("flags and redacts them", () => {
    const token = ["github", "pat", "a".repeat(22), "b".repeat(59)].join("_");
    const scanner = new SecurityScanner();
    const result = scanner.scan(`token ${token} end`);
    expect(result.safe).toBe(false);
    expect(result.flags.map((f) => f.pattern)).toEqual(["github-pat"]);
    expect(scanner.redact(`token ${token} end`)).toBe("token [GITHUB_PAT] end");
  });
});
