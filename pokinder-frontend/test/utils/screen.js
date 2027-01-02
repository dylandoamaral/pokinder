import { act } from "@testing-library/react";

const listeners = new Set();
let isTouch = false;

function matches(query) {
  if (query === "(hover: none)") return isTouch;

  const [, dimension, limit] = query.match(/max-(width|height): (\d+)px/) || [];

  if (dimension === undefined) return false;
  return (dimension === "width" ? window.innerWidth : window.innerHeight) <= Number(limit);
}

/**
 * Replace `window.matchMedia`, which doesn't exist in jsdom. Only max-width, max-height and hover match.
 */
export function mockMatchMedia() {
  window.matchMedia = (query) => ({
    matches: matches(query),
    addEventListener: (_, listener) => listeners.add(listener),
    removeEventListener: (_, listener) => listeners.delete(listener),
  });
}

export function resizeScreen(width, height) {
  act(() => {
    window.innerWidth = width;
    window.innerHeight = height;
    listeners.forEach((listener) => listener());
  });
}

export function setTouchScreen(newIsTouch) {
  act(() => {
    isTouch = newIsTouch;
    listeners.forEach((listener) => listener());
  });
}

export function countMediaListeners() {
  return listeners.size;
}
