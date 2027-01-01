import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";

import { mockBackend } from "../../../utils/backend";
import { mockLayout } from "../../../utils/layout";

import ExplorePokedexCards from "../../../../src/page/Explore/Pokedex/ExplorePokedexCards";

import { initInternationalization } from "../../../../src/context/internationalization";
import { ThemeProvider } from "../../../../src/context/theme";

const FILTERS = {};

function buildPokedexFusion(information) {
  return {
    fusion_id: "fusion-1",
    has_voted: true,
    fusion_information: {
      fusion_path: "25.1a",
      fusion_is_removed: false,
      fusion_head_name: "Pikachu",
      fusion_head_name_separator_index: "4",
      fusion_head_type_1: "Electric",
      fusion_head_type_2: null,
      fusion_head_weight: 60,
      fusion_head_height: 4,
      fusion_body_name: "Bulbasaur",
      fusion_body_name_separator_index: "4",
      fusion_body_type_1: "Grass",
      fusion_body_type_2: "Poison",
      fusion_body_weight: 69,
      fusion_body_height: 7,
      fusion_references: [],
      ...information,
    },
  };
}

function renderPokedex(fusion) {
  mockBackend({
    "GET /explore/fusion/count": () => ({ data: 1 }),
    "GET /explore/pokedex": () => ({ data: [fusion] }),
    "GET /reference_family": () => ({ data: [] }),
  });

  render(
    <ThemeProvider>
      <QueryClientProvider client={new QueryClient()}>
        <ExplorePokedexCards filters={FILTERS} />
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

beforeAll(() => initInternationalization());
beforeEach(() => mockLayout());
afterEach(() => vi.restoreAllMocks());

describe("Test cases for ExplorePokedexCards", () => {
  it("Removed fusion should be displayed as old", async () => {
    renderPokedex(buildPokedexFusion({ fusion_is_removed: true }));

    expect(await screen.findByText("25.1 (Old)")).toBeTruthy();
  });

  it("Existing references should be listed in the proposal form", async () => {
    renderPokedex(
      buildPokedexFusion({ fusion_references: [{ family_name: "Zelda", name: "Link" }] }),
    );

    fireEvent.click(await screen.findByText("Propose reference"));

    expect(await screen.findByText("Zelda - Link")).toBeTruthy();
  });
});
