import { describe, it, expect, vi, afterEach } from "vitest";

interface ApiAtRender {
  onboarding?: { getState: () => Promise<{ complete: boolean }> };
  preset?: { history?: () => Promise<string[]> };
}

const apiAtRender = vi.hoisted(() => [] as unknown[]);

vi.mock("react-dom/client", () => ({
  createRoot: () => ({
    render: () => {
      apiAtRender.push((globalThis as unknown as { window: { api?: unknown } }).window.api);
    },
  }),
}));
vi.mock("../../src/renderer/src/App", () => ({ App: () => null }));
vi.mock("../../src/renderer/styles/index.css", () => ({}));

describe("renderer entry in browser mode", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("has the mock API, with onboarding done, in place before the app renders", async () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("document", { getElementById: () => ({}) });

    await import("../../src/renderer/src/main");
    await vi.waitFor(() => expect(apiAtRender).toHaveLength(1));

    const api = apiAtRender[0] as ApiAtRender | undefined;
    expect(api).toBeDefined();
    expect((await api?.onboarding?.getState())?.complete).toBe(true);
    // WelcomeScreen calls this on mount
    expect(await api?.preset?.history?.()).toEqual([]);
  });
});
