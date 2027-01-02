import {
  MAXIMUM_REFERENCES,
  findCloseReferences,
  searchReferences,
} from "../../src/utils/reference";

function buildReference(name, family) {
  return { id: `${family}-${name}`, name, family: { id: family, name: family } };
}

function searchNames(input, references) {
  return searchReferences(input, references).references.map(({ name }) => name);
}

describe("Test cases for searchReferences", () => {
  it("Names starting by the input should come first, then the family", () => {
    const references = [
      buildReference("Doctor Mario", "Nintendo"),
      buildReference("Luigi", "Mario"),
      buildReference("Mario Paint", "Games"),
      buildReference("Sonic", "Sega"),
    ];

    expect(searchNames("mario", references)).toEqual(["Mario Paint", "Luigi", "Doctor Mario"]);
  });

  it.each(["zelda link", "Link  ZELDA", " link zel "])(
    "Words of %j should be found in any order",
    (input) => {
      const references = [buildReference("Link", "Zelda"), buildReference("Ganon", "Zelda")];

      expect(searchNames(input, references)).toEqual(["Link"]);
    },
  );

  it.each([
    [MAXIMUM_REFERENCES, false],
    [MAXIMUM_REFERENCES + 1, true],
  ])("References should be limited among %i matches", (length, hasMore) => {
    const references = Array.from({ length }, (_, i) => buildReference(`Mario ${i}`, "Mario"));

    const result = searchReferences("", references);

    expect(result.references).toHaveLength(MAXIMUM_REFERENCES);
    expect(result.hasMore).toBe(hasMore);
  });

  it.each([
    ["pokemon", "Pokémon"],
    ["Pokémon", "Pokemon"],
    ["spiderman", "Spider-Man"],
    ["spider-man", "Spiderman"],
  ])("Input %j should find %j", (input, name) => {
    expect(searchNames(input, [buildReference(name, "Other")])).toEqual([name]);
  });
});

describe("Test cases for findCloseReferences", () => {
  const references = ["Wario", "Kairi", "Mario", "Link", "Sonic"].map((name) =>
    buildReference(name, "Games"),
  );

  it.each([
    ["Mairo", ["Mario", "Kairi"]],
    ["Lonk", ["Link"]],
    ["Marioo", ["Mario", "Wario"]],
    ["Zelda", []],
    ["Li", []],
  ])("References close to %j should be %j", (input, names) => {
    expect(findCloseReferences(input, references).map(({ name }) => name)).toEqual(names);
  });
});
