import { fireEvent, render, screen } from "@testing-library/react";

import { setTouchScreen } from "../../utils/screen";

import VoteCardReference from "../../../src/page/Vote/VoteCardReference";

const WADDLE_DEE = {
  family_name: "Kirby",
  name: "Waddle Dee",
  source: "https://example.com/waddle-dee",
};
const GANON = {
  family_name: "Zelda",
  name: "Ganon",
  source: "https://example.com/ganon",
};

// Tap like a browser does, and return whether the link is followed.
function tap(element) {
  fireEvent.pointerDown(element);
  return fireEvent.click(element);
}

function isUnfolded(link) {
  return link.getAttribute("aria-expanded") === "true";
}

describe("Test cases for VoteCardReference", () => {
  afterEach(() => setTouchScreen(false));

  it("Link should be named by the full reference and only keep the first letter apart", () => {
    render(<VoteCardReference reference={WADDLE_DEE} />);

    const link = screen.getByRole("link", { name: "Kirby - Waddle Dee" });

    expect(link.getAttribute("href")).toBe(WADDLE_DEE.source);
    expect([...link.children].map((child) => child.textContent)).toEqual([
      "K",
      "irby - Waddle Dee",
    ]);
  });

  it("First click should follow the link when the screen can hover", () => {
    render(<VoteCardReference reference={WADDLE_DEE} />);

    expect(tap(screen.getByRole("link"))).toBe(true);
  });

  it("First tap should unfold the name and the second one follow the link on a touch screen", () => {
    setTouchScreen(true);
    render(<VoteCardReference reference={WADDLE_DEE} />);
    const link = screen.getByRole("link");
    expect(isUnfolded(link)).toBe(false);

    expect(tap(link)).toBe(false);
    expect(isUnfolded(link)).toBe(true);

    expect(tap(link)).toBe(true);
  });

  it("Tap outside of the reference should fold it on a touch screen", () => {
    setTouchScreen(true);
    render(
      <>
        <VoteCardReference reference={WADDLE_DEE} />
        <VoteCardReference reference={GANON} />
      </>,
    );
    const [waddleDee, ganon] = screen.getAllByRole("link");

    tap(waddleDee);
    tap(ganon);
    expect([waddleDee, ganon].map(isUnfolded)).toEqual([false, true]);

    fireEvent.pointerDown(document.body);
    expect(isUnfolded(ganon)).toBe(false);
  });
});
