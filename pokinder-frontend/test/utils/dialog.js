/** Add the methods of `<dialog>` missing from jsdom, without the focus and the top layer of browsers. */
export function mockDialog() {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
}
