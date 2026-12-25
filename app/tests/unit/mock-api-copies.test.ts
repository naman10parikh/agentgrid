import { describe, it, expect } from "vitest";
import { mockApi } from "../../src/renderer/src/lib/mock-api";

describe("Mock API returns copies, as IPC does", () => {
  it("adding a pane does not change a grid the app already holds", async () => {
    const created = await mockApi.grid.create(1, 2, "claude", "/tmp");
    const loaded = await mockApi.preset.load();

    const pane = await mockApi.pane.add("claude", "/tmp");

    expect(created.panes).toHaveLength(2);
    expect(loaded?.panes).toHaveLength(2);
    // What App.tsx does with the returned pane
    const ids = [...created.panes, pane!].map((p) => p.id);
    expect(new Set(ids).size).toBe(3);
    expect((await mockApi.grid.get())?.panes).toHaveLength(3);
  });
});
