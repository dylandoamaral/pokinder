import { fireEvent, render, screen } from "@testing-library/react";

import { mockBackend } from "../../utils/backend";

import ExploreMenuFiltersModal from "../../../src/page/Explore/ExploreMenuFiltersModal";

import { initInternationalization } from "../../../src/context/internationalization";

beforeAll(() => initInternationalization());

describe("Test cases for ExploreMenuFiltersModal", () => {
  it("Creator should be selectable by name", async () => {
    mockBackend({ "GET /creator": () => ({ data: ["Arita", "Sugimori"] }) });
    const setFilters = vi.fn();
    const filters = { creatorName: "All" };
    render(
      <ExploreMenuFiltersModal
        defaultFilters={filters}
        filters={filters}
        setFilters={setFilters}
        isVisible
        onClose={() => {}}
      />,
    );

    fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
    fireEvent.click(await screen.findByText("Sugimori"));
    fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));

    expect(setFilters).toHaveBeenCalledWith({ creatorName: "Sugimori" });
  });

  it("Unlock status should be selectable", () => {
    const setFilters = vi.fn();
    const filters = { unlockStatus: "All" };
    render(
      <ExploreMenuFiltersModal
        defaultFilters={filters}
        filters={filters}
        setFilters={setFilters}
        isVisible
        onClose={() => {}}
      />,
    );

    fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
    fireEvent.click(screen.getByText("Locked"));
    fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));

    expect(setFilters).toHaveBeenCalledWith({ unlockStatus: "Locked" });
  });
});
