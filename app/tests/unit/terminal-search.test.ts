import { createRequire } from "node:module";
import { afterEach, describe, expect, it, vi } from "vitest";

// The tests run in node with no DOM, so run the component's effects directly with a fixed query.
vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  return {
    ...actual,
    useState: () => ["foo", () => {}],
    useRef: () => ({ current: null }),
    useEffect: (effect: () => void) => effect(),
  };
});

const { TerminalSearch } = await import("../../src/renderer/src/components/TerminalSearch");

// The real xterm and search addon, loaded as CommonJS
vi.stubGlobal("self", globalThis);
const require = createRequire(import.meta.url);
const { Terminal } = require("@xterm/xterm") as typeof import("@xterm/xterm");
const { SearchAddon } = require("@xterm/addon-search") as typeof import("@xterm/addon-search");
vi.unstubAllGlobals();

describe("TerminalSearch", () => {
  let terminal: InstanceType<typeof Terminal> | null = null;

  afterEach(() => {
    terminal?.dispose();
    terminal = null;
  });

  it("selects a match without crashing on a terminal made like the panes' (no allowProposedApi)", async () => {
    const term = new Terminal({ cols: 80, rows: 24 });
    terminal = term;
    const searchAddon = new SearchAddon();
    term.loadAddon(searchAddon);
    // Selection needs an opened terminal, so only record the call
    const select = vi.spyOn(term, "select").mockImplementation(() => {});
    await new Promise<void>((resolve) => term.write("error: foo", resolve));

    expect(() =>
      TerminalSearch({ searchAddon, terminal: term, onClose: () => {} }),
    ).not.toThrow();
    expect(select).toHaveBeenCalledWith(7, 0, 3);
  });
});
