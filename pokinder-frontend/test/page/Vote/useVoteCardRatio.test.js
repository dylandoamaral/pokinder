import { renderHook } from "@testing-library/react";

import { resizeScreen } from "../../utils/screen";

import useVoteCardRatio from "../../../src/page/Vote/useVoteCardRatio";

describe("Test cases for useVoteCardRatio", () => {
  it.each([
    { name: "phone", width: 390, height: 664, expected: 0.75 },
    { name: "small laptop", width: 1366, height: 650, expected: 0.6 },
    { name: "laptop", width: 1440, height: 789, expected: 0.75 },
    { name: "desktop", width: 1920, height: 950, expected: 1 },
  ])("$name should return $expected", ({ width, height, expected }) => {
    resizeScreen(width, height);

    const { result } = renderHook(useVoteCardRatio);

    expect(result.current).toBe(expected);
  });
});
