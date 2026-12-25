import { describe, it, expect, vi, afterEach } from "vitest";

const h = vi.hoisted(() => ({
  dialog: { focus: () => {} },
  cleanups: [] as Array<() => void>,
}));

// The tests run in node with no DOM, so the hooks are stubbed: a stand-in is the dialog element, and the
// effects run at once.
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => [initial, () => {}],
  useEffect: (effect: () => void | (() => void)) => {
    const cleanup = effect();
    if (cleanup) h.cleanups.push(cleanup);
  },
  useCallback: (fn: unknown) => fn,
  useRef: (initial: unknown) => ({ current: initial === null ? h.dialog : initial }),
}));

import { Settings } from "../../src/renderer/src/components/Settings";

describe("Settings focus", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("takes the focus from the terminal when it opens and gives it back when it closes", () => {
    const page = { body: {}, activeElement: null as unknown };
    const terminal = { focus: () => void (page.activeElement = terminal) };
    h.dialog.focus = () => void (page.activeElement = h.dialog);
    page.activeElement = terminal;
    vi.stubGlobal("document", page);
    vi.stubGlobal("window", { addEventListener: () => {}, removeEventListener: () => {} });

    const tree = Settings({ isOpen: true, onClose: () => {} }) as any;
    expect(page.activeElement).toBe(h.dialog);
    // A div takes the focus only with a tabIndex
    expect(tree.props.children.props.tabIndex).toBe(-1);

    // The browser moves the focus to the body when the focused element goes away
    page.activeElement = page.body;
    for (const cleanup of h.cleanups) cleanup();
    expect(page.activeElement).toBe(terminal);
  });
});
