import en from "../../src/lang/en.json";
import fr from "../../src/lang/fr.json";

// NOTE: pokemon names are at the end of the files and English ones are the keys, so they aren't in en.json.
const FIRST_POKEMON = "Bulbasaur";

// NOTE: languages don't have the same plural forms.
const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;

function getTexts(translation) {
  const keys = Object.keys(translation);
  const texts = keys.includes(FIRST_POKEMON) ? keys.slice(0, keys.indexOf(FIRST_POKEMON)) : keys;
  return [...new Set(texts.map((text) => text.replace(PLURAL_SUFFIX, "")))].sort();
}

describe("Test cases for translations", () => {
  it("English and French should translate the same texts", () => {
    expect(getTexts(en)).toEqual(getTexts(fr));
  });
});
