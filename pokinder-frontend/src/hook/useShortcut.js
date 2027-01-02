import useEventListener from "./useEventListener";

const FIELDS = "input, textarea, select, [contenteditable]";
// NOTE: Menus and modals declare themselves with this attribute, since they don't always have the focus.
const OVERLAYS = "[data-blocks-shortcuts]";

function isShortcut(event) {
  // NOTE: Holding the key isn't a new press, and modifiers are used by the browser (Alt + Left to go back).
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return false;
  if (event.target.closest?.(FIELDS)) return false;

  return document.querySelector(OVERLAYS) === null;
}

/**
 * Call the handler when the key is pressed, unless the user is typing or has a menu or a modal open.
 */
export default function useShortcut(key, handler) {
  useEventListener("keydown", (event) => {
    if (event.key === key && isShortcut(event)) handler();
  });
}
