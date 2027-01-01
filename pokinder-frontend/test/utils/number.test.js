import { formatNumber, formatPercentage } from "../../src/utils/number";

// NOTE: French uses non breaking spaces.
const normalizeSpaces = (text) => text.replace(/\s/g, " ");

describe("Test cases for formatNumber function", () => {
  it.each([
    { locale: "en", expected: "1,234,567" },
    { locale: "fr", expected: "1 234 567" },
  ])("Number should be formatted as $expected in $locale", ({ locale, expected }) => {
    expect(normalizeSpaces(formatNumber(1234567, locale))).toBe(expected);
  });
});

describe("Test cases for formatPercentage function", () => {
  it.each([
    { current: 1, total: 3, locale: "en", expected: "33.33%" },
    { current: 1, total: 3, locale: "fr", expected: "33,33 %" },
    { current: 0, total: 0, locale: "en", expected: "0.00%" },
  ])(
    "$current over $total should be formatted as $expected in $locale",
    ({ current, total, locale, expected }) => {
      expect(normalizeSpaces(formatPercentage(current, total, locale))).toBe(expected);
    },
  );
});
