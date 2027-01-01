import { fireEvent, render } from "@testing-library/react";

import useShortcut from "../../src/hook/useShortcut";

function Shortcut({ handler, children }) {
  useShortcut("ArrowLeft", handler);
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
