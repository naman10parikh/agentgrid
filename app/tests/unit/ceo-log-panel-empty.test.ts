import { describe, it, expect, vi, afterEach } from "vitest";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

// Small hook store, so effects can run without a DOM.
const hooks = vi.hoisted(() => ({
  state: [] as unknown[],
  cursor: 0,
  effects: [] as Array<() => unknown>,
}));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => {
    const slot = hooks.cursor++;
    if (!(slot in hooks.state)) hooks.state[slot] = initial;
    const set = (next: unknown) => {
      hooks.state[slot] = typeof next === "function" ? next(hooks.state[slot]) : next;
    };
    return [hooks.state[slot], set];
  },
  useRef: (initial: unknown) => ({ current: initial }),
  useCallback: (fn: unknown) => fn,
  useEffect: (fn: () => unknown) => {
    hooks.effects.push(fn);
  },
}));

import { CEOLogPanel } from "../../src/renderer/src/components/CEOLogPanel";

function render(): ReactElement {
  hooks.cursor = 0;
  hooks.effects = [];
  return CEOLogPanel();
}

describe("CEOLogPanel with an empty log", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows no sample entries when the main process reports an empty log", async () => {
    vi.stubGlobal("window", {
      api: { ceoLog: { getAll: async () => [], onEntry: () => () => {} } },
    });

    render();
    for (const effect of hooks.effects) effect();
    await new Promise((resolve) => setTimeout(resolve, 0));

    const html = renderToStaticMarkup(render());
    expect(html).not.toContain("All 6 panes spawned successfully");
    expect(html).toContain("No log entries");
  });
});
