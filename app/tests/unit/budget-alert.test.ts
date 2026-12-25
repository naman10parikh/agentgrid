import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { showToast } = vi.hoisted(() => ({ showToast: vi.fn() }));

// The tests run in node with no DOM, so run the component's effect directly.
vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  return {
    ...actual,
    useRef: (initial: unknown) => ({ current: initial }),
    useEffect: (effect: () => void) => {
      effect();
    },
  };
});
vi.mock("../../src/renderer/src/components/Toast", () => ({ showToast }));

const { BudgetAlert } = await import("../../src/renderer/src/components/BudgetAlert");

describe("BudgetAlert", () => {
  let costUsd = 0;
  let budget = 1;
  const page = { hidden: false };

  beforeEach(() => {
    vi.useFakeTimers();
    showToast.mockClear();
    costUsd = 0.5;
    budget = 1;
    page.hidden = false;
    vi.stubGlobal("document", page);
    vi.stubGlobal("window", {
      api: {
        cost: {
          getTotal: async () => ({ tokens: 1, costUsd }),
          getBudget: async () => budget,
        },
      },
    });
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("warns once when the session cost passes the budget, and again for a new budget", async () => {
    BudgetAlert();
    await vi.advanceTimersByTimeAsync(2000);
    expect(showToast).not.toHaveBeenCalled();

    costUsd = 1.5;
    await vi.advanceTimersByTimeAsync(6000);
    expect(showToast).toHaveBeenCalledTimes(1);
    expect(showToast.mock.calls[0][0]).toBe("warning");
    expect(showToast.mock.calls[0][1]).toContain("$1.50");

    budget = 1.2;
    await vi.advanceTimersByTimeAsync(4000);
    expect(showToast).toHaveBeenCalledTimes(2);
  });

  it("keeps the warning until the window is visible", async () => {
    costUsd = 1.5;
    page.hidden = true;
    BudgetAlert();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(showToast).not.toHaveBeenCalled();

    page.hidden = false;
    await vi.advanceTimersByTimeAsync(2000);
    expect(showToast).toHaveBeenCalledTimes(1);
  });

  // App needs a DOM to render its grid screen, so the wiring is checked in the source
  it("is mounted by the app with the container that shows the toast", () => {
    const app = readFileSync(new URL("../../src/renderer/src/App.tsx", import.meta.url), "utf-8");
    expect(app).toContain("<ToastContainer />");
    expect(app).toContain("<BudgetAlert />");
  });
});
