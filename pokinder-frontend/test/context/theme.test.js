import { render } from "@testing-library/react";

import indexHtml from "../../index.html?raw";
import { ThemeProvider } from "../../src/context/theme";

function runInlineScript() {
  const { head } = new DOMParser().parseFromString(indexHtml, "text/html");
  new Function(head.querySelector("script:not([src])").textContent)();
}

function getTheme() {
  return document.documentElement.getAttribute("theme");
}

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe("Test cases for theme", () => {
  it.each([
    { preferDark: false, expected: "superball" },
    { preferDark: true, expected: "hyperball" },
  ])(
    "First visit should use $expected before and after the application starts",
    ({ preferDark, expected }) => {
      vi.stubGlobal("matchMedia", () => ({ matches: preferDark }));

      runInlineScript();
      expect(getTheme()).toBe(expected);

      render(<ThemeProvider />);
      expect(getTheme()).toBe(expected);
    },
  );
});
