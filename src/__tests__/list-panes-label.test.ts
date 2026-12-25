import { describe, expect, it, vi } from "vitest";

vi.mock("node:child_process", () => ({
  execFileSync: vi.fn(() => ""),
  execSync: vi.fn((cmd: string) =>
    cmd.includes("list-panes -a")
      ? "main:1.1|1|API|auth|node|/w|running|123\nmain:1.2|2||zsh|/x||456"
      : "%1|1|API|auth|node|/w|running|123\n%2|2||zsh|/x||456",
  ),
}));

import { listAllPanes, listPanes } from "../lib/tmux.js";

const named = {
  label: "API|auth",
  command: "node",
  directory: "/w",
  status: "running",
  panePid: 123,
};

describe("a pane label that holds |", () => {
  it("does not shift the fields listPanes reads", () => {
    const [first, second] = listPanes();
    expect(first).toMatchObject(named);
    expect(second).toMatchObject({ label: "Pane 2", command: "zsh", status: "", panePid: 456 });
  });

  it("does not shift the fields listAllPanes reads", () => {
    const [first, second] = listAllPanes();
    expect(first).toMatchObject(named);
    expect(second).toMatchObject({ label: "(unnamed)", command: "zsh", status: "", panePid: 456 });
  });
});
