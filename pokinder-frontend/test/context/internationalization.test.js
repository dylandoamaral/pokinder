import i18n from "i18next";

import { initInternationalization } from "../../src/context/internationalization";

function mockBrowserLanguages(languages) {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(languages);
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.lang = "";
});
afterEach(() => vi.restoreAllMocks());

describe("Test cases for internationalization", () => {
  it.each([
    { browserLanguages: [], expected: "en" },
    { browserLanguages: ["fr-CA", "en-US"], expected: "fr" },
    { browserLanguages: ["de"], expected: "en" },
    { browserLanguages: ["de-DE", "fr-FR", "en"], expected: "fr" },
    { browserLanguages: ["en-US", "fr"], expected: "en" },
  ])(
    "First visit should use $expected when the browser prefers $browserLanguages",
    ({ browserLanguages, expected }) => {
      mockBrowserLanguages(browserLanguages);

      initInternationalization();

      expect(i18n.language).toBe(expected);
      expect(document.documentElement.lang).toBe(expected);
    },
  );

  it("Chosen language should be used instead of the browser one", () => {
    mockBrowserLanguages(["fr"]);
    localStorage.setItem("pokinderLang", "en");

    initInternationalization();

    expect(document.documentElement.lang).toBe("en");
  });

  it("Page language should follow the chosen language", async () => {
    mockBrowserLanguages(["en"]);
    initInternationalization();

    await i18n.changeLanguage("fr");

    expect(document.documentElement.lang).toBe("fr");
  });
});
