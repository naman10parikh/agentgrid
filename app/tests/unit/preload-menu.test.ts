import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

type Listener = (event: unknown, ...args: unknown[]) => void;
type Api = {
  menu?: { onCommand: (callback: (command: string, index?: number) => void) => () => void };
};

const electron = vi.hoisted(() => ({
  api: null as unknown,
  listeners: new Map<string, Set<(event: unknown, ...args: unknown[]) => void>>(),
}));

vi.mock("electron", () => ({
  contextBridge: {
    exposeInMainWorld: (_name: string, api: unknown) => {
      electron.api = api;
    },
  },
  ipcRenderer: {
    on: (channel: string, listener: Listener) => {
      const set = electron.listeners.get(channel) ?? new Set<Listener>();
      set.add(listener);
      electron.listeners.set(channel, set);
    },
    removeListener: (channel: string, listener: Listener) => {
      electron.listeners.get(channel)?.delete(listener);
    },
    invoke: async () => null,
    send: () => {},
  },
  webUtils: { getPathForFile: () => "" },
}));

import "../../src/preload/index";

const api = electron.api as Api;
const src = join(__dirname, "../../src");
const mainSource = readFileSync(join(src, "main/index.ts"), "utf-8");
const appSource = readFileSync(join(src, "renderer/src/App.tsx"), "utf-8");
const sent = [...mainSource.matchAll(/webContents\.send\("menu:([a-z-]+)"/g)].map((m) => m[1]);

function send(channel: string, ...args: unknown[]): void {
  for (const listener of electron.listeners.get(channel) ?? []) listener({}, ...args);
}

describe("application menu", () => {
  it("passes every command the menu sends on to the window", () => {
    expect(sent.length).toBeGreaterThan(0);
    const got: Array<[string, number | undefined]> = [];
    const unsubscribe = api.menu?.onCommand((command, index) => got.push([command, index]));

    for (const command of sent) send(`menu:${command}`, command === "focus-pane" ? 2 : undefined);
    expect(got).toEqual(sent.map((c) => [c, c === "focus-pane" ? 2 : undefined]));

    unsubscribe?.();
    send("menu:new-pane");
    expect(got).toHaveLength(sent.length);
  });

  it("has a case in the window for every command", () => {
    for (const command of sent) expect(appSource).toContain(`case "${command}":`);
  });
});
