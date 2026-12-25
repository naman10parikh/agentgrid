import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const react = vi.hoisted(() => ({
  effects: [] as Array<() => unknown>,
  refs: [] as Array<{ current: unknown }>,
}));

// Enough of React to call the component once as a function; each test runs the effects it needs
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

// Like xterm, it reports a resize only when the size really changes
vi.mock("@xterm/xterm", () => ({
  Terminal: class {
    cols = 80;
    rows = 24;
    unicode = {};
    listeners: Array<(size: { cols: number; rows: number }) => void> = [];
    constructor(public options: { fontSize: number }) {}
    loadAddon(addon: { activate?: (term: unknown) => void }) {
      addon.activate?.(this);
    }
    onResize(listener: (size: { cols: number; rows: number }) => void) {
      this.listeners.push(listener);
    }
    resize(cols: number, rows: number) {
      if (cols === this.cols && rows === this.rows) return;
      this.cols = cols;
      this.rows = rows;
      for (const listener of this.listeners) listener({ cols, rows });
    }
    open() {}
    onSelectionChange() {}
    onData() {}
    write() {}
    focus() {}
    dispose() {}
  },
}));
// A container that holds 80 columns at the default font size of 13
vi.mock("@xterm/addon-fit", () => ({
  FitAddon: class {
    term: any;
    activate(term: unknown) {
      this.term = term;
    }
    proposeDimensions() {
      return { cols: Math.floor(1040 / this.term.options.fontSize), rows: 24 };
    }
    fit() {
      const { cols, rows } = this.proposeDimensions();
      this.term.resize(cols, rows);
    }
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
vi.mock("@xterm/addon-unicode11", () => ({ Unicode11Addon: class {} }));
vi.mock("@xterm/addon-image", () => ({ ImageAddon: class {} }));
vi.mock("../../src/renderer/src/components/PaneSettings", () => ({ PaneSettings: () => null }));
vi.mock("../../src/renderer/src/components/TerminalSearch", () => ({ TerminalSearch: () => null }));

import { TerminalPane } from "../../src/renderer/src/components/TerminalPane";

describe("changing a pane's font size", () => {
  const resize = vi.fn();
  let keydown: (event: unknown) => void;

  beforeEach(() => {
    react.effects = [];
    react.refs = [];
    resize.mockClear();
    vi.stubGlobal("requestAnimationFrame", (callback: () => void) => {
      callback();
      return 1;
    });
    // The container keeps its size in these tests, so the observer never fires
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function mount(settings?: { getAll: () => Promise<Record<string, unknown>> }) {
    vi.stubGlobal("window", {
      api: { terminal: { write: () => {}, resize, onData: () => () => {} }, settings },
      addEventListener: (_type: string, listener: (event: unknown) => void) => {
        keydown = listener;
      },
      removeEventListener: () => {},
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
    const [createTerminal, , listenForKeys] = react.effects;
    createTerminal();
    listenForKeys();
  }

  it("tells the terminal its new size when a key zooms in", () => {
    mount();
    expect(resize).not.toHaveBeenCalled();

    keydown({ metaKey: true, key: "=", preventDefault: () => {} });

    expect(resize).toHaveBeenLastCalledWith("pane-1", 74, 24);
  });

  it("tells the terminal its new size when the saved font size loads", async () => {
    mount({ getAll: async () => ({ terminalFontSize: 10 }) });

    await vi.waitFor(() => expect(resize).toHaveBeenLastCalledWith("pane-1", 104, 24));
  });
});
