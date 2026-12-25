import { describe, it, expect, vi } from "vitest";

// The tests run in node with no DOM, so the hooks are stubbed and the element tree is read directly.
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => [initial, () => {}],
  useEffect: () => {},
  useCallback: (fn: unknown) => fn,
  useRef: (initial: unknown) => ({ current: initial }),
}));

describe("Settings backdrop", () => {
  it("closes on a click that starts on it, not on a drag that starts in the dialog", async () => {
    const { Settings } = await import("../../src/renderer/src/components/Settings");
    const onClose = vi.fn();
    const backdrop = Settings({ isOpen: true, onClose }) as any;
    const outside = { name: "backdrop" };
    const inside = { name: "license box" };

    // The browser sends the click of such a drag to the backdrop, which holds both ends of it
    backdrop.props.onMouseDown?.({ target: inside, currentTarget: outside });
    backdrop.props.onClick({ target: outside, currentTarget: outside });
    expect(onClose).not.toHaveBeenCalled();

    backdrop.props.onMouseDown({ target: outside, currentTarget: outside });
    backdrop.props.onClick({ target: outside, currentTarget: outside });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
