import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const react = vi.hoisted(() => ({ states: [] as unknown[], setters: [] as any[] }));

// Enough of React to call the component once as a function and run its effects
vi.mock("react", () => ({
  useState: (initial: unknown) => {
    const setter = vi.fn();
    react.setters.push(setter);
    return [react.states.length ? react.states.shift() : initial, setter];
  },
  useRef: (initial: unknown) => ({ current: initial }),
  useCallback: (fn: unknown) => fn,
  useEffect: (fn: () => unknown) => {
    fn();
  },
}));

import { StatusBar } from "../../src/renderer/src/components/StatusBar";

describe("StatusBar CI badge", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    react.setters = [];
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("drops the last folder's result when the focused folder has no runs", async () => {
    const actionsStatus = vi.fn(async () => null);
    vi.stubGlobal("window", { api: { github: { actionsStatus } } });
    vi.stubGlobal("document", {
      hidden: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    // connectedPanes, focusedLatency, appVersion, liveCost, costComparison, showCostTooltip, actionsStatus
    react.states = [
      new Set(),
      null,
      "v0.1.0",
      null,
      null,
      false,
      { conclusion: "success", name: "repo A" },
    ];
    StatusBar({
      grid: {
        rows: 1,
        cols: 1,
        panes: [
          {
            id: "b",
            label: "Agent B",
            status: "idle",
            agent: "claude",
            cwd: "/folder-without-ci",
            row: 0,
            col: 0,
            rowSpan: 1,
            colSpan: 1,
          },
        ],
      },
      focusedPaneId: "b",
    });
    await vi.advanceTimersByTimeAsync(0);

    expect(actionsStatus).toHaveBeenCalledWith("/folder-without-ci");
    expect(react.setters[6]).toHaveBeenLastCalledWith(null);
  });
});
