import { render, screen } from "@testing-library/react";

import Heading from "../../../../src/component/atom/Heading/Heading";

describe("Test cases for Heading", () => {
  it("Heading should be the main one by default", () => {
    render(<Heading>Settings</Heading>);

    expect(screen.getByRole("heading", { level: 1, name: "Settings" })).toBeTruthy();
  });

  it("Heading should use the given level", () => {
    render(<Heading level={2}>Propose reference</Heading>);

    expect(screen.getByRole("heading", { level: 2, name: "Propose reference" })).toBeTruthy();
  });

  it("Visually hidden heading should stay available for screen readers", () => {
    render(<Heading visuallyHidden>Explore</Heading>);

    expect(screen.getByRole("heading", { level: 1, name: "Explore" })).toBeTruthy();
  });
});
