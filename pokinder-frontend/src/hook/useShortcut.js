import useEventListener from "./useEventListener";

const FIELDS = "input, textarea, select, [contenteditable]";
// NOTE: Menus and modals declare themselves with this attribute, since they don't always have the focus.
const OVERLAYS = "[data-blocks-shortcuts]";

function isShortcut(event, key, withControl) {
  if (event.key?.toLowerCase() !== key.toLowerCase()) return false;
  // NOTE: Holding the key isn't a new press, and modifiers are used by the browser (Alt + Left to go back).
  if (event.repeat || event.altKey) return false;
  // NOTE: Command replaces Control on macOS, and adding Shift is another shortcut (Ctrl + Shift + Z to redo).
  if ((event.ctrlKey || event.metaKey) !== withControl) return false;
  if (withControl && event.shiftKey) return false;
  if (event.target.closest?.(FIELDS)) return false;

  return document.querySelector(OVERLAYS) === null;
}

/**
 * Call the handler when the key is pressed (with Control or Command if needed), unless the user is typing or has a menu or a modal open.
 */
export default function useShortcut(key, handler, { withControl = false } = {}) {
  useEventListener("keydown", (event) => {
    if (!isShortcut(event, key, withControl)) return;

    // NOTE: The browser also has its own action, such as reopening a tab with Command + Z on Safari.
    if (withControl) event.preventDefault();
    handler();
  });
}
