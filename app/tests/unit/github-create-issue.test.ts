import { describe, it, expect, vi } from "vitest";
import { execSync, execFileSync } from "child_process";

vi.mock("child_process", () => ({
  execSync: vi.fn(() => ""),
  execFileSync: vi.fn(() => "https://github.com/acme/app/issues/12\n"),
}));

import { GitHubIntegration } from "../../src/main/github-integration";

describe("GitHubIntegration createIssue", () => {
  it("passes agent text as plain arguments, never through a shell", () => {
    const gh = new GitHubIntegration();
    vi.mocked(execSync).mockClear();
    const body = "Fails in `touch /tmp/x` and $(whoami)";

    const issue = gh.createIssue({ cwd: "/tmp", title: "Bug", body, labels: ["bug"] });

    expect(execSync).not.toHaveBeenCalled();
    const [cmd, args] = vi.mocked(execFileSync).mock.calls[0]!;
    expect(cmd).toBe("gh");
    expect(args).toEqual([
      "issue",
      "create",
      "--title",
      "Bug",
      "--body",
      body,
      "--label",
      "bug",
    ]);
    expect(issue).toEqual({ url: "https://github.com/acme/app/issues/12", number: 12 });
  });
});
