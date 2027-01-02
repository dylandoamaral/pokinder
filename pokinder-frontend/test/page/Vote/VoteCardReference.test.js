import { render, screen } from "@testing-library/react";

import VoteCardReference from "../../../src/page/Vote/VoteCardReference";

describe("Test cases for VoteCardReference", () => {
  it("Link should be named by the full reference and only keep the first letter apart", () => {
    const reference = {
      family_name: "Kirby",
      name: "Waddle Dee",
      source: "https://example.com/waddle-dee",
    };
    render(<VoteCardReference reference={reference} />);

    const link = screen.getByRole("link", { name: "Kirby - Waddle Dee" });

    expect(link.getAttribute("href")).toBe(reference.source);
    expect([...link.children].map((child) => child.textContent)).toEqual([
      "K",
      "irby - Waddle Dee",
    ]);
  });
});
