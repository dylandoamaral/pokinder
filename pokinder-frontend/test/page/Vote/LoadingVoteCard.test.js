import { render } from "@testing-library/react";

import { resizeScreen } from "../../utils/screen";

import LoadingVoteCard from "../../../src/page/Vote/LoadingVoteCard";

describe("Test cases for LoadingVoteCard", () => {
  it.each([
    { name: "phone", width: 390, height: 664, expected: ["340px", "367.5px"] },
    { name: "short laptop", width: 1366, height: 650, expected: ["380px", "368px"] },
    { name: "laptop", width: 1440, height: 789, expected: ["380px", "413.75px"] },
    { name: "desktop", width: 1920, height: 950, expected: ["380px", "490px"] },
  ])("Card size on $name should be $expected", ({ width, height, expected }) => {
    resizeScreen(width, height);

    const { container } = render(<LoadingVoteCard hasFocus />);
    const { style } = container.querySelector("[class*='background']");

    expect([style.width, style.height]).toEqual(expected);
  });
});
