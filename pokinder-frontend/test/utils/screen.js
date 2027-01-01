import { act } from "@testing-library/react";

const listeners = new Set();

function matches(query) {
  const [, dimension, limit] = query.match(/max-(width|height): (\d+)px/) || [];

  if (dimension === undefined) return false;
  return (dimension === "width" ? window.innerWidth : window.innerHeight) <= Number(limit);
}

/**
 * Replace `window.matchMedia`, which doesn't exist in jsdom. Only max-width and max-height match.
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

export function countMediaListeners() {
  return listeners.size;
}
