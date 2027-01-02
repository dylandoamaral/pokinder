import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";

import ExploreMenu from "../../../src/page/Explore/ExploreMenu";
import { MODE_HISTORY, MODE_RANKING } from "../../../src/page/Explore/modes";

import { initInternationalization } from "../../../src/context/internationalization";

const PARAMETERS = { headNameOrCategory: "Mr. Mime", upvoteEnabled: false };

function CurrentSearch() {
  return <output>{useLocation().search}</output>;
}

function renderExploreMenu() {
  render(
    <MemoryRouter initialEntries={["/explore"]}>
      <ExploreMenu
        defaultFilters={{}}
        filters={{}}
        parameters={PARAMETERS}
        setParameters={() => {}}
        currentMode={MODE_RANKING}
      />
      <CurrentSearch />
    </MemoryRouter>,
  );
}

beforeAll(() => initInternationalization());

describe("Test cases for ExploreMenu", () => {
  it("Mode should be a link keeping the other parameters", () => {
    renderExploreMenu();

    const link = screen.getByRole("link", { name: "History" });
    const { pathname, searchParams } = new URL(link.href);

    expect(pathname).toBe("/explore");
    expect(Object.fromEntries(searchParams)).toEqual({
      headNameOrCategory: "Mr. Mime",
      upvoteEnabled: "false",
      mode: MODE_HISTORY,
    });
    expect(link.getAttribute("aria-current")).toBeNull();
  });

  it("Current mode should be announced and not navigate", () => {
    renderExploreMenu();
    const link = screen.getByRole("link", { current: "page" });

    fireEvent.click(link);

    expect(link.textContent).toBe("Ranking");
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it.each(["ctrlKey", "metaKey", "shiftKey"])(
    "Current mode should be handled by the browser with %s",
    (key) => {
      renderExploreMenu();

      // NOTE: fireEvent returns false when the default action is prevented.
      expect(fireEvent.click(screen.getByRole("link", { current: "page" }), { [key]: true })).toBe(
        true,
      );
    },
  );
});
