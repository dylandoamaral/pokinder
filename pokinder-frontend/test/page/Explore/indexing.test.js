import { getIndexing } from "../../../src/page/Explore/indexing";
import {
  MODE_HISTORY,
  MODE_POKEDEX,
  MODE_RANKING,
  MODE_REFERENCE,
} from "../../../src/page/Explore/modes";

const DEFAULT_FILTERS = {
  headNameOrCategory: "All",
  bodyNameOrCategory: "All",
  creatorName: "All",
};

function getIndexingWithFilters(mode, filters = {}) {
  return getIndexing(mode, { ...DEFAULT_FILTERS, ...filters }, DEFAULT_FILTERS);
}

describe("Test cases for getIndexing function", () => {
  it.each([MODE_RANKING, MODE_REFERENCE])("Mode %s should be indexed", (mode) => {
    expect(getIndexingWithFilters(mode)).toEqual({
      canonical: `https://pokinder.com/explore?mode=${mode}`,
      noindex: false,
    });
  });

  it.each([MODE_HISTORY, MODE_POKEDEX, "unknown"])("Mode %s should not be indexed", (mode) => {
    expect(getIndexingWithFilters(mode).noindex).toBe(true);
  });

  it("One filter should be indexed", () => {
    expect(getIndexingWithFilters(MODE_RANKING, { headNameOrCategory: "Mr. Mime" })).toEqual({
      canonical: "https://pokinder.com/explore?mode=ranking&headNameOrCategory=Mr.+Mime",
      noindex: false,
    });
  });

  it("Several filters should not be indexed and keep the same order", () => {
    expect(
      getIndexingWithFilters(MODE_RANKING, {
        creatorName: "Red",
        headNameOrCategory: "Pikachu",
      }),
    ).toEqual({
      canonical:
        "https://pokinder.com/explore?mode=ranking&headNameOrCategory=Pikachu&creatorName=Red",
      noindex: true,
    });
  });
});
