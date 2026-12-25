import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const react = vi.hoisted(() => ({
  effects: [] as Array<() => unknown>,
  refs: [] as Array<{ current: any }>,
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

vi.mock("@xterm/xterm", () => ({
  Terminal: class {
    unicode = {};
    constructor(public options: Record<string, unknown>) {}
    loadAddon() {}
    onResize() {}
    open() {}
    onSelectionChange() {}
    onData() {}
    write() {}
    focus() {}
    dispose() {}
  },
}));
const fit = vi.hoisted(() => vi.fn());
vi.mock("@xterm/addon-fit", () => ({
  FitAddon: class {
    fit = fit;
    proposeDimensions() {
      return { cols: 80, rows: 24 };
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

describe("terminal settings", () => {
  let listeners: Set<(change: { key: string; value: unknown }) => void>;

  beforeEach(() => {
    react.effects = [];
    react.refs = [];
    listeners = new Set();
    fit.mockClear();
    vi.stubGlobal("requestAnimationFrame", (callback: () => void) => {
      callback();
      return 1;
    });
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

  function mount(saved: Record<string, unknown>) {
    vi.stubGlobal("window", {
      api: {
        terminal: { write: () => {}, resize: () => {}, onData: () => () => {} },
        settings: {
          getAll: async () => saved,
          onChange: (listener: (change: { key: string; value: unknown }) => void) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
          },
        },
      },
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
    const unmount = react.effects[0]() as () => void;
    return { options: react.refs[1].current.options as Record<string, unknown>, unmount };
  }

  it("applies the saved scrollback to a new terminal", async () => {
    const { options } = mount({ terminalScrollback: 100000 });
    await vi.waitFor(() => expect(options.scrollback).toBe(100000));
  });

  it("applies a change made in Settings to an open terminal, until it closes", () => {
    const { options, unmount } = mount({});
    const change = (key: string, value: unknown) => {
      for (const listener of listeners) listener({ key, value });
    };

    fit.mockClear();
    change("terminalFontSize", 18);
    expect(options.fontSize).toBe(18);
    expect(fit).toHaveBeenCalled();
    change("terminalScrollback", 5000);
    change("terminalCursorStyle", "underline");
    change("terminalCursorBlink", false);
    expect(options).toMatchObject({
      scrollback: 5000,
      cursorStyle: "underline",
      cursorBlink: false,
    });

    unmount();
    expect(listeners.size).toBe(0);
  });
});
