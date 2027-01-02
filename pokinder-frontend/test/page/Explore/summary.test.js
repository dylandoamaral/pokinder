import i18n from "i18next";

import {
  MODE_HISTORY,
  MODE_POKEDEX,
  MODE_RANKING,
  MODE_REFERENCE,
} from "../../../src/page/Explore/modes";
import { getSummary } from "../../../src/page/Explore/summary";

import { initInternationalization } from "../../../src/context/internationalization";

const DEFAULT_FILTERS = {
  headNameOrCategory: "All",
  bodyNameOrCategory: "All",
  referenceFamilyName: "All",
  referenceName: "All",
  creatorName: "All",
};

function getSummaryWithFilters(mode, filters) {
  return getSummary(i18n.t, mode, { ...DEFAULT_FILTERS, ...filters }, DEFAULT_FILTERS);
}

beforeAll(() => initInternationalization());
afterEach(() => i18n.changeLanguage("en"));

describe("Test cases for getSummary function", () => {
  it.each([
    { filters: {}, expected: "Best fusions, community ranking" },
    {
      filters: { headNameOrCategory: "Pikachu" },
      expected: "Best Pikachu head fusions, community ranking",
    },
    {
      filters: { bodyNameOrCategory: "Pikachu" },
      expected: "Best Pikachu body fusions, community ranking",
    },
    {
      filters: { referenceFamilyName: "Zelda" },
      expected: "Best fusions inspired by Zelda, community ranking",
    },
    { filters: { creatorName: "Red" }, expected: "Best fusions by Red, community ranking" },
    {
      filters: { headNameOrCategory: "Pikachu", creatorName: "Red" },
      expected: "Best fusions, community ranking",
    },
  ])("Ranking with $filters should be titled '$expected'", ({ filters, expected }) => {
    expect(getSummaryWithFilters(MODE_RANKING, filters).title).toBe(expected);
  });

  it("Title should be translated", async () => {
    await i18n.changeLanguage("fr");

    expect(getSummaryWithFilters(MODE_RANKING, { headNameOrCategory: "Charizard" }).title).toBe(
      "Meilleures fusions avec Dracaufeu comme tête, classement de la communauté",
    );
  });

  it("Each mode should have its own title and description about the game", () => {
    const summaries = [MODE_RANKING, MODE_REFERENCE, MODE_HISTORY, MODE_POKEDEX].map((mode) =>
      getSummaryWithFilters(mode),
    );

    expect(new Set(summaries.map(({ title }) => title)).size).toBe(4);
    expect(new Set(summaries.map(({ description }) => description)).size).toBe(4);
    summaries.forEach(({ description }) =>
      expect(description).toContain("Pokémon Infinite Fusion"),
    );
  });
});
