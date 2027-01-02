import { fireEvent, render, screen } from "@testing-library/react";

import Picture from "../../../../src/component/atom/Picture/Picture";

describe("Test cases for Picture", () => {
  it("Image failing to load should be replaced by a placeholder with the same name", () => {
    render(<Picture src="missing.webp" alt="Fusion sprite" />);

    fireEvent.error(screen.getByAltText("Fusion sprite"));

    expect(screen.queryByAltText("Fusion sprite")).toBeNull();
    expect(screen.getByRole("img", { name: "Fusion sprite" }).tagName).toBe("svg");
  });

  it("New source should be loaded after a failure", () => {
    const { rerender } = render(<Picture src="missing.webp" alt="Fusion sprite" />);
    fireEvent.error(screen.getByAltText("Fusion sprite"));

    rerender(<Picture src="other.webp" alt="Fusion sprite" />);

    expect(screen.getByAltText("Fusion sprite").getAttribute("src")).toBe("other.webp");
  });
});
