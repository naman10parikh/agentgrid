import { afterEach, describe, expect, it, vi } from "vitest";

const electron = vi.hoisted(() => ({
  sent: [] as Array<{ channel: string; payload: unknown }>,
  api: null as unknown,
}));

vi.mock("electron", () => ({
  contextBridge: {
    exposeInMainWorld: (_name: string, api: unknown) => {
      electron.api = api;
    },
  },
  ipcRenderer: {
    on: () => {},
    invoke: async () => null,
    send: (channel: string, payload: unknown) => electron.sent.push({ channel, payload }),
  },
  webUtils: { getPathForFile: (file: { name: string }) => `/tmp/${file.name}` },
}));

// Enough of React to call the component once as a function: state keeps its first value, effects do not run
vi.mock("react", () => ({
  useState: (initial: unknown) => [initial, () => {}],
  useRef: (initial: unknown) => ({ current: initial }),
  useCallback: (fn: unknown) => fn,
  useEffect: () => {},
}));
vi.mock("@xterm/xterm", () => ({ Terminal: class {} }));
vi.mock("@xterm/addon-fit", () => ({ FitAddon: class {} }));
vi.mock("@xterm/addon-search", () => ({ SearchAddon: class {} }));
vi.mock("@xterm/addon-serialize", () => ({ SerializeAddon: class {} }));
vi.mock("@xterm/addon-web-links", () => ({ WebLinksAddon: class {} }));
vi.mock("@xterm/addon-webgl", () => ({ WebglAddon: class {} }));
vi.mock("@xterm/addon-unicode11", () => ({ Unicode11Addon: class {} }));
vi.mock("@xterm/addon-image", () => ({ ImageAddon: class {} }));
vi.mock("../../src/renderer/src/components/PaneSettings", () => ({ PaneSettings: () => null }));
vi.mock("../../src/renderer/src/components/TerminalSearch", () => ({ TerminalSearch: () => null }));

import "../../src/preload/index";
import { TerminalPane } from "../../src/renderer/src/components/TerminalPane";
import { IPC } from "../../src/shared/types";

function findAll(node: any, match: (props: any) => boolean): any[] {
  if (Array.isArray(node)) return node.flatMap((child) => findAll(child, match));
  if (!node || typeof node !== "object" || !node.props) return [];
  return [...(match(node.props) ? [node] : []), ...findAll(node.props.children, match)];
}

describe("dropping a file on a terminal", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("writes the file's path to that pane", () => {
    vi.stubGlobal("window", { api: electron.api });
    const tree = TerminalPane({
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
    // The terminal area is the drop target with a drag-leave handler; the pane header has none
    const [target] = findAll(tree, (props) => Boolean(props.onDrop && props.onDragLeave));

    target.props.onDrop({
      preventDefault: () => {},
      stopPropagation: () => {},
      // No .path, as in Electron 32 and later. The last name would press Enter, so it is not typed
      dataTransfer: {
        files: [{ name: "report.pdf" }, { name: "my $(x).pdf" }, { name: "a\nb.pdf" }],
      },
    });

    expect(electron.sent).toEqual([
      { channel: IPC.TERMINAL_INPUT, payload: { paneId: "pane-1", data: "/tmp/report.pdf " } },
      {
        channel: IPC.TERMINAL_INPUT,
        payload: { paneId: "pane-1", data: "/tmp/my\\ \\$\\(x\\).pdf " },
      },
    ]);
  });
});
