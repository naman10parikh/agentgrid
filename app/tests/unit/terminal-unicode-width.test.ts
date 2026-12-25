import { afterEach, describe, expect, it, vi } from "vitest";

const react = vi.hoisted(() => ({
  effects: [] as Array<() => unknown>,
  refs: [] as Array<{ current: unknown }>,
}));
const xterm = vi.hoisted(() => ({ activeVersion: "6", versions: ["6"] }));

// Enough of React to call the component once as a function; the test runs the effect it needs
vi.mock("react", () => ({
  useState: (initial: unknown) => [initial, () => {}],
  useRef: (initial: unknown) => {
    const ref = { current: initial };
    react.refs.push(ref);
    return ref;
  },
  useCallback: (fn: unknown) => fn,
  useEffect: (effect: () => unknown) => {
    react.effects.push(effect);
  },
}));
// Like xterm, it refuses term.unicode unless the proposed API is allowed
vi.mock("@xterm/xterm", () => ({
  Terminal: class {
    constructor(public options: { allowProposedApi?: boolean }) {}
    get unicode() {
      if (!this.options.allowProposedApi) {
        throw new Error("You must set the allowProposedApi option to true to use proposed API");
      }
      return xterm;
    }
    loadAddon(addon: { activate?: (term: unknown) => void }) {
      addon.activate?.(this);
    }
    onResize() {}
    open() {}
    onSelectionChange() {}
    onData() {}
    write() {}
    dispose() {}
  },
}));
vi.mock("@xterm/addon-unicode11", () => ({
  Unicode11Addon: class {
    activate(term: { unicode: { versions: string[] } }) {
      term.unicode.versions.push("11");
    }
  },
}));
vi.mock("@xterm/addon-fit", () => ({
  FitAddon: class {
    fit() {}
  },
}));
vi.mock("@xterm/addon-search", () => ({ SearchAddon: class {} }));
vi.mock("@xterm/addon-serialize", () => ({ SerializeAddon: class {} }));
vi.mock("@xterm/addon-web-links", () => ({ WebLinksAddon: class {} }));
vi.mock("@xterm/addon-webgl", () => ({
  WebglAddon: class {
    onContextLoss() {}
  },
}));
vi.mock("@xterm/addon-image", () => ({ ImageAddon: class {} }));
vi.mock("../../src/renderer/src/components/PaneSettings", () => ({ PaneSettings: () => null }));
vi.mock("../../src/renderer/src/components/TerminalSearch", () => ({ TerminalSearch: () => null }));

import { TerminalPane } from "../../src/renderer/src/components/TerminalPane";

describe("character widths in a pane", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses the Unicode 11 table, where an emoji is two cells wide as in tmux", () => {
    vi.stubGlobal("requestAnimationFrame", () => 1);
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.stubGlobal("window", {
      api: { terminal: { write: () => {}, resize: () => {}, onData: () => () => {} } },
    });
    TerminalPane({
      pane: {
        id: "pane-1",
        label: "Agent 1",
        status: "idle",
        agent: "claude",
        cwd: "/tmp",
        row: 0,
        col: 0,
        rowSpan: 1,
        colSpan: 1,
      },
      isFocused: true,
      onFocus: () => {},
      onClose: () => {},
      onRename: () => {},
    });
    react.refs[0].current = {}; // the container element
    react.effects[0]();

    expect(xterm.versions).toContain("11");
    expect(xterm.activeVersion).toBe("11");
  });
});
