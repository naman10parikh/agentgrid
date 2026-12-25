import { afterEach, describe, expect, it, vi } from "vitest";

const react = vi.hoisted(() => ({ states: [] as unknown[] }));

// Enough of React to call the component once as a function, with the state each test sets
vi.mock("react", () => ({
  useState: (initial: unknown) => [react.states.length ? react.states.shift() : initial, () => {}],
  useRef: (initial: unknown) => ({ current: initial }),
  useCallback: (fn: unknown) => fn,
  useEffect: () => {},
}));

import { StatusBar } from "../../src/renderer/src/components/StatusBar";

function findAll(node: any, match: (props: any) => boolean): any[] {
  if (Array.isArray(node)) return node.flatMap((child) => findAll(child, match));
  if (!node || typeof node !== "object" || !node.props) return [];
  return [...(match(node.props) ? [node] : []), ...findAll(node.props.children, match)];
}

function ciBadge(conclusion: string) {
  vi.stubGlobal("window", {});
  // connectedPanes, focusedLatency, appVersion, liveCost, costComparison, showCostTooltip, actionsStatus
  react.states = [new Set(), null, "v0.1.0", null, null, false, { conclusion, name: "build" }];
  const tree = StatusBar({ grid: { rows: 1, cols: 1, panes: [] }, focusedPaneId: null });
  const [badge] = findAll(tree, (props) => String(props.title ?? "").startsWith("CI: "));
  return { text: [badge.props.children].flat().join(""), className: badge.props.className };
}

describe("StatusBar CI label", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows a run that timed out as failed", () => {
    const badge = ciBadge("timed_out");
    expect(badge.text).toBe("CI:fail");
    expect(badge.className).toContain("text-red-400");
  });

  it.each([
    ["success", "CI:pass"],
    ["failure", "CI:fail"],
    ["cancelled", "CI:cancelled"],
    ["neutral", "CI:neutral"],
    ["action_required", "CI:needs action"],
    ["in_progress", "CI:run"],
    ["queued", "CI:run"],
  ])("shows %s as %s", (conclusion, text) => {
    expect(ciBadge(conclusion).text).toBe(text);
  });
});
