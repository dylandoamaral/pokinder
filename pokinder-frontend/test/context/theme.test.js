import { render } from "@testing-library/react";

import { themes } from "../../src/data/themes";

import { balls } from "../../src/asset";
import { ThemeProvider } from "../../src/context/theme";

beforeEach(() => {
  localStorage.clear();
  document.head.innerHTML = '<link rel="icon" />';
});

describe("Test cases for theme", () => {
  it.each(themes)("%s should use its ball as favicon", (theme) => {
    localStorage.setItem("pokinderTheme", theme);

    render(<ThemeProvider />);

    expect(balls[theme]).toContain("svg");
    expect(document.head.querySelector("link[rel='icon']").getAttribute("href")).toBe(balls[theme]);
  });
});
