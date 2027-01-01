import { render } from "@testing-library/react";

import { themes } from "../../src/data/themes";

import indexHtml from "../../index.html?raw";
import { balls } from "../../src/asset";
import { ThemeProvider } from "../../src/context/theme";

function runInlineScript() {
  const { head } = new DOMParser().parseFromString(indexHtml, "text/html");
  new Function(head.querySelector("script:not([src])").textContent)();
}

function getTheme() {
  return document.documentElement.getAttribute("theme");
}

beforeEach(() => {
  localStorage.clear();
  document.head.innerHTML = '<link rel="icon" />';
});
afterEach(() => vi.unstubAllGlobals());

describe("Test cases for theme", () => {
  it.each([
    { preferDark: false, expected: "pokeball" },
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

  it.each(themes)("%s should use its ball as favicon", (theme) => {
    localStorage.setItem("pokinderTheme", theme);

    render(<ThemeProvider />);

    expect(balls[theme]).toContain("svg");
    expect(document.head.querySelector("link[rel='icon']").getAttribute("href")).toBe(balls[theme]);
  });
});
