import en from "../../src/lang/en.json";
import fr from "../../src/lang/fr.json";

// NOTE: pokemon names are at the end of the files and English ones are the keys, so they aren't in en.json.
const FIRST_POKEMON = "Bulbasaur";

function getTexts(translation) {
  const keys = Object.keys(translation);
  return keys.includes(FIRST_POKEMON) ? keys.slice(0, keys.indexOf(FIRST_POKEMON)) : keys;
}

describe("Test cases for translations", () => {
  it("English and French should translate the same texts", () => {
    expect(getTexts(en).sort()).toEqual(getTexts(fr).sort());
  });
});
