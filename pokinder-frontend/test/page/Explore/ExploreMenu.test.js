import { fireEvent, render, screen } from "@testing-library/react";
import i18n from "i18next";

import ExploreMenu from "../../../src/page/Explore/ExploreMenu";
import { MODE_HISTORY } from "../../../src/page/Explore/modes";

import { initInternationalization } from "../../../src/context/internationalization";

const DEFAULT_FILTERS = {
  headNameOrCategory: "All",
  bodyNameOrCategory: "All",
  referenceFamilyName: "All",
  referenceName: "All",
  creatorName: "All",
  downvoteEnabled: true,
  favoriteEnabled: true,
  upvoteEnabled: true,
};

function renderMenu(parameters) {
  const setParameters = vi.fn();

  render(
    <ExploreMenu
      defaultFilters={DEFAULT_FILTERS}
      filters={{ ...DEFAULT_FILTERS, ...parameters }}
      parameters={parameters}
      setParameters={setParameters}
      currentMode={MODE_HISTORY}
      setCurrentMode={vi.fn()}
    />,
  );

  return setParameters;
}

beforeAll(() => initInternationalization());
afterEach(() => i18n.changeLanguage("en"));

describe("Test cases for ExploreMenu", () => {
  it.each([
    { language: "en", filter: { headNameOrCategory: "Charizard" }, expected: "Head: Charizard" },
    { language: "fr", filter: { headNameOrCategory: "Charizard" }, expected: "Tête : Dracaufeu" },
    { language: "en", filter: { bodyNameOrCategory: "Starter" }, expected: "Body: Starter" },
    { language: "en", filter: { referenceName: "Dragon: Z" }, expected: "Reference: Dragon: Z" },
    { language: "en", filter: { creatorName: "Ice" }, expected: "Creator: Ice" },
    { language: "fr", filter: { creatorName: "Ice" }, expected: "Créateur : Ice" },
    { language: "en", filter: { downvoteEnabled: false }, expected: "Without downvotes" },
    { language: "fr", filter: { favoriteEnabled: false }, expected: "Sans favoris" },
  ])(
    "Filter $filter should be displayed as '$expected'",
    async ({ language, filter, expected }) => {
      await i18n.changeLanguage(language);
      renderMenu(filter);

      expect(screen.getByText(expected)).toBeTruthy();
    },
  );

  it("Click on a filter should only remove this one", () => {
    const setParameters = renderMenu({ creatorName: "Ice", downvoteEnabled: false });

    fireEvent.click(screen.getByText("Without downvotes"));

    expect(setParameters).toHaveBeenCalledWith({ creatorName: "Ice" });
  });
});
