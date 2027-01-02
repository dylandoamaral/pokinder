import { fireEvent, render } from "@testing-library/react";

import useShortcut from "../../src/hook/useShortcut";

function Shortcut({ handler, children, shortcut = "ArrowLeft", options }) {
  useShortcut(shortcut, handler, options);
  return children;
}

function renderShortcut(children = null) {
  const handler = vi.fn();
  return { ...render(<Shortcut handler={handler}>{children}</Shortcut>), handler };
}

describe("Test cases for useShortcut", () => {
  it("Shortcut should be called for its key only", () => {
    const { handler } = renderShortcut();

    fireEvent.keyDown(document.body, { key: "ArrowRight" });
    expect(handler).not.toHaveBeenCalled();

    fireEvent.keyDown(document.body, { key: "ArrowLeft" });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it.each([
    { name: "held key", event: { repeat: true } },
    { name: "browser shortcut", event: { altKey: true } },
  ])("Shortcut should ignore a $name", ({ event }) => {
    const { handler } = renderShortcut();

    fireEvent.keyDown(document.body, { key: "ArrowLeft", ...event });

    expect(handler).not.toHaveBeenCalled();
  });

  it.each([
    { name: "Control", event: { key: "z", ctrlKey: true }, calls: 1 },
    { name: "Command", event: { key: "z", metaKey: true }, calls: 1 },
    { name: "Control and caps lock", event: { key: "Z", ctrlKey: true }, calls: 1 },
    { name: "no modifier", event: { key: "z" }, calls: 0 },
    { name: "Control and Shift", event: { key: "Z", ctrlKey: true, shiftKey: true }, calls: 0 },
  ])("Shortcut with control should be called $calls times with $name", ({ event, calls }) => {
    const handler = vi.fn();
    render(<Shortcut handler={handler} shortcut="z" options={{ withControl: true }} />);

    fireEvent.keyDown(document.body, event);

    expect(handler).toHaveBeenCalledTimes(calls);
  });

  it("Shortcut should be ignored while typing in a field", () => {
    const { handler, getByRole } = renderShortcut(<input />);

    fireEvent.keyDown(getByRole("textbox"), { key: "ArrowLeft" });

    expect(handler).not.toHaveBeenCalled();
  });

  it("Shortcut should be ignored until the menu or modal is closed", () => {
    const { handler, rerender } = renderShortcut(<div data-blocks-shortcuts />);

    fireEvent.keyDown(document.body, { key: "ArrowLeft" });
    expect(handler).not.toHaveBeenCalled();

    rerender(<Shortcut handler={handler} />);
    fireEvent.keyDown(document.body, { key: "ArrowLeft" });
    expect(handler).toHaveBeenCalledTimes(1);
  });
});
