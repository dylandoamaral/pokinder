import i18n from "i18next";

import { getFusionDescription, getName, getTypes } from "../../src/utils/pokemon";

import { initInternationalization } from "../../src/context/internationalization";

describe("Test cases for getName function", () => {
  const cases = [
    {
      headName: "Hoothoot",
      headNameIndexSeparator: "4",
      bodyName: "Clefable",
      bodyNameIndexSeparator: "4.3",
      expected: "Hootfable",
    },
    {
      headName: "Whimsicott",
      headNameIndexSeparator: "6",
      bodyName: "Kangaskhan",
      bodyNameIndexSeparator: "6",
      expected: "Whimsikhan",
    },
    {
      headName: "Klinklang",
      headNameIndexSeparator: "5.4",
      bodyName: "Girafarig",
      bodyNameIndexSeparator: "4",
      expected: "Klinkfarig",
    },
    {
      headName: "Girafarig",
      headNameIndexSeparator: "4",
      bodyName: "Klinklang",
      bodyNameIndexSeparator: "5.4",
      expected: "Giraklang",
    },
  ];

  cases.forEach(
    ({ headName, headNameIndexSeparator, bodyName, bodyNameIndexSeparator, expected }) => {
      test(`Name should work properly for ${headName} + ${bodyName} = ${expected}`, () => {
        expect(getName(headName, headNameIndexSeparator, bodyName, bodyNameIndexSeparator)).toBe(
          expected,
        );
      });
    },
  );
});

describe("Test cases for getTypes function", () => {
  it.each([
    {
      title: "second type of the body",
      types: ["Electric", null, "Grass", "Poison"],
      expected: ["Electric", "Poison"],
    },
    {
      title: "only type of the body",
      types: ["Electric", null, "Water", null],
      expected: ["Electric", "Water"],
    },
    {
      title: "first type of the body to avoid a duplicate",
      types: ["Poison", null, "Grass", "Poison"],
      expected: ["Poison", "Grass"],
    },
    {
      title: "nothing when the types are identical",
      types: ["Fire", "Flying", "Fire", null],
      expected: ["Fire"],
    },
  ])("Head type should be completed by the $title", ({ types, expected }) => {
    expect(getTypes(...types)).toEqual(expected);
  });
});

describe("Test cases for getFusionDescription function", () => {
  beforeAll(() => initInternationalization());
  afterEach(() => i18n.changeLanguage("en"));

  it.each([
    { language: "en", creators: [], expected: "Pikachu and Charizard fusion" },
    {
      language: "en",
      creators: [{ name: "Red" }, { name: "Blue" }],
      expected: "Pikachu and Charizard fusion by Red & Blue",
    },
    { language: "fr", creators: [], expected: "Fusion entre Pikachu et Dracaufeu" },
    {
      language: "fr",
      creators: [{ name: "Red" }],
      expected: "Fusion entre Pikachu et Dracaufeu par Red",
    },
  ])("Fusion should be described as '$expected'", async ({ language, creators, expected }) => {
    await i18n.changeLanguage(language);

    expect(getFusionDescription(i18n.t, "Pikachu", "Charizard", creators)).toBe(expected);
  });
});
