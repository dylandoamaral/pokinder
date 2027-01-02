import { act, fireEvent, render, screen } from "@testing-library/react";
import { toast } from "react-toastify";

import Modal from "../../../../src/component/atom/Modal/Modal";
import Select from "../../../../src/component/atom/Select/Select";
import Toasts from "../../../../src/component/atom/Toasts/Toasts";

import { initInternationalization } from "../../../../src/context/internationalization";

const OPTIONS = [{ label: "Group", options: [{ label: "Pikachu", value: "pikachu" }] }];

function renderModal(children) {
  const onClose = vi.fn();
  const view = render(
    <Modal title="Some modal" isVisible onClose={onClose}>
      {children}
    </Modal>,
  );

  return { ...view, onClose, dialog: screen.getByRole("dialog", { name: "Some modal" }) };
}

beforeAll(() => initInternationalization());

describe("Test cases for Modal", () => {
  it("Hidden modal should not be rendered", () => {
    render(<Modal title="Some modal" isVisible={false} onClose={() => {}} />);

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Modal should be opened with the focus and closed when unmounted", () => {
    const { dialog, unmount } = renderModal();
    expect(dialog.open).toBe(true);
    expect(document.activeElement).toBe(dialog);

    unmount();

    expect(dialog.open).toBe(false);
  });

  it("Only a click on the backdrop should close the modal", () => {
    const { dialog, onClose } = renderModal(<p>Content</p>);

    fireEvent.click(screen.getByText("Content"));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Escape should close the menu of a select before the modal", async () => {
    const { dialog, onClose } = renderModal(<Select options={OPTIONS} />);
    const select = screen.getByRole("combobox");

    fireEvent.keyDown(select, { key: "ArrowDown" });
    expect(dialog.contains(await screen.findByText("Pikachu"))).toBe(true);
    fireEvent.keyDown(select, { key: "Escape" });
    expect(screen.queryByText("Pikachu")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(select, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Toasts should be displayed inside the modal while it is opened", async () => {
    render(<Toasts />);
    const { dialog, unmount } = renderModal();

    act(() => toast("Some message"));
    const message = await screen.findByText("Some message");
    expect(dialog.contains(message)).toBe(true);

    unmount();

    expect(document.body.contains(message)).toBe(true);
  });
});
