import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import NotFound from "../../../src/page/NotFound/NotFound";

import { initInternationalization } from "../../../src/context/internationalization";

beforeAll(() => initInternationalization());

describe("Test cases for NotFound page", () => {
  it("Links should lead to the vote page and to the history", () => {
    render(
      <MemoryRouter>
        <NotFound />
      </MemoryRouter>,
    );

    const links = screen.getAllByRole("link").map((link) => link.getAttribute("href"));

    expect(links).toEqual(["/", "/explore?mode=history"]);
  });
});
