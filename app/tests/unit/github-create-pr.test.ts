import { describe, it, expect, vi } from "vitest";
import { execFileSync } from "child_process";

vi.mock("child_process", () => ({
  execSync: vi.fn(() => ""),
  // Like the real gh: pr create rejects --json and prints the new PR's URL
  execFileSync: vi.fn((cmd: string, args: string[]) => {
    if (cmd !== "gh") return "";
    if (args.includes("--json")) throw new Error("unknown flag: --json");
    return "https://github.com/acme/app/pull/34\n";
  }),
}));

import { GitHubIntegration } from "../../src/main/github-integration";

describe("GitHubIntegration createPR", () => {
  it("returns the PR that gh opened after the push", () => {
    const gh = new GitHubIntegration();

    const pr = gh.createPR({ cwd: "/tmp", branch: "fix-a", title: "Fix", body: "Body" });

    expect(pr).toEqual({ url: "https://github.com/acme/app/pull/34", number: 34, title: "Fix" });
    expect(vi.mocked(execFileSync).mock.calls.at(-1)![1]).toEqual([
      "pr",
      "create",
      "--title",
      "Fix",
      "--body",
      "Body",
      "--base",
      "main",
    ]);
  });
});
