import { fireEvent, render, screen } from "@testing-library/react";

import MenuSubMenuLanguage from "../../../../src/component/organism/Menu/MenuSubMenuLanguage";

import { flags } from "../../../../src/asset";
import { initInternationalization, languages } from "../../../../src/context/internationalization";

function getDisplayedFlags() {
  return screen.getAllByRole("img").map(({ alt, src }) => ({ alt, src }));
}

beforeEach(() => {
  localStorage.setItem("pokinderLang", "en");
  initInternationalization();
});

describe("Test cases for MenuSubMenuLanguage", () => {
  it("Each language should have a local flag", () => {
    for (const { flag } of languages) expect(flags[flag]).toContain("svg");
  });

  it("Flags should be described by their language and follow the current one", () => {
    render(<MenuSubMenuLanguage onClose={() => {}} />);
    expect(getDisplayedFlags().map(({ alt }) => alt)).toEqual(["English", "English", "Français"]);

    fireEvent.click(screen.getByText("Français"));

    const [current, , french] = getDisplayedFlags();
    expect(current.alt).toBe("Français");
    expect(current).toEqual(french);
  });
});
