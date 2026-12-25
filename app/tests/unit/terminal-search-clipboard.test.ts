import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The tests run in node with no DOM: collect the pane's effects and run only the one that makes the terminal.
const state = vi.hoisted(() => ({
  effects: [] as Array<() => void>,
  onSelection: null as null | (() => void),
}));

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  return {
    ...actual,
    useState: (initial: unknown) => [initial, () => {}],
    useRef: (initial: unknown) => ({ current: initial ?? {} }),
    useEffect: (effect: () => void) => {
      state.effects.push(effect);
    },
  };
});

vi.mock("@xterm/xterm", () => ({
  Terminal: class {
    options = {};
    unicode = { activeVersion: "6" };
    element = { contains: (node: unknown) => node === "terminal-textarea" };
    loadAddon() {}
    open() {}
    write() {}
    onData() {}
    onResize() {}
    onSelectionChange(callback: () => void) {
      state.onSelection = callback;
    }
    getSelection() {
      return "foo";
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
vi.mock("@xterm/addon-unicode11", () => ({ Unicode11Addon: class {} }));
vi.mock("@xterm/addon-image", () => ({ ImageAddon: class {} }));
vi.mock("@xterm/addon-webgl", () => ({
  WebglAddon: class {
    onContextLoss() {}
  },
}));
vi.mock("../../src/renderer/src/components/PaneSettings", () => ({ PaneSettings: () => null }));

const { TerminalPane } = await import("../../src/renderer/src/components/TerminalPane");

describe("TerminalPane copy-on-select", () => {
  const writeText = vi.fn(async () => {});
  const page = { activeElement: "" };

  beforeEach(() => {
    state.effects.length = 0;
    writeText.mockClear();
    vi.stubGlobal("window", {});
    vi.stubGlobal("document", page);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    vi.stubGlobal("requestAnimationFrame", () => 0);
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    TerminalPane({
      pane: {
        id: "p1",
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
    state.effects[0]();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps the clipboard when the search bar selects a match", () => {
    page.activeElement = "search-input";
    state.onSelection!();
    expect(writeText).not.toHaveBeenCalled();
  });

  it("still copies what the person selects in the terminal", () => {
    page.activeElement = "terminal-textarea";
    state.onSelection!();
    expect(writeText).toHaveBeenCalledWith("foo");
  });
});
