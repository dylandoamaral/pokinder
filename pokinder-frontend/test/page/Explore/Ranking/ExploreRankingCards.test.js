import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";

import { mockBackend } from "../../../utils/backend";
import { mockLayout } from "../../../utils/layout";

import ExploreRankingCards from "../../../../src/page/Explore/Ranking/ExploreRankingCards";

import { AuthenticationProvider } from "../../../../src/context/authentication";
import { initInternationalization } from "../../../../src/context/internationalization";
import { ThemeProvider } from "../../../../src/context/theme";

const FILTERS = {};
const ONE_MINUTE = 60 * 1000;

function renderRanking(refreshedAt) {
  const requests = mockBackend({
    "GET /explore/fusion/count": () => ({ data: 1 }),
    "GET /explore/ranking": () => ({
      data: [
        {
          fusion_id: "fusion-1",
          fusion_path: "25.1",
          fusion_is_removed: false,
          fusion_head_name: "Pikachu",
          fusion_head_name_separator_index: "4",
          fusion_body_name: "Bulbasaur",
          fusion_body_name_separator_index: "4",
          fusion_references: [],
          fusion_rank: 1,
          fusion_score: 180,
          fusion_vote_count: 10,
          ranking_refreshed_at: refreshedAt,
        },
      ],
    }),
  });

  render(
    <ThemeProvider>
      <AuthenticationProvider>
        <QueryClientProvider client={new QueryClient()}>
          <ExploreRankingCards filters={FILTERS} />
        </QueryClientProvider>
      </AuthenticationProvider>
    </ThemeProvider>,
  );

  return requests;
}

beforeAll(() => initInternationalization());
beforeEach(() => mockLayout());
afterEach(() => vi.restoreAllMocks());

describe("Test cases for ExploreRankingCards", () => {
  it("Last refresh should be displayed without requesting the ranking again", async () => {
    const requests = renderRanking(new Date(Date.now() - 12 * ONE_MINUTE).toISOString());

    expect(await screen.findByText("Ranking updated 12 minutes ago")).toBeTruthy();
    expect(await screen.findByText("25.1")).toBeTruthy();
    expect(requests.filter(({ route }) => route === "GET /explore/ranking")).toHaveLength(1);
  });

  it("Nothing should be displayed when the last refresh is unknown", async () => {
    renderRanking(null);

    expect(await screen.findByText("25.1")).toBeTruthy();
    expect(screen.queryByText(/Ranking updated/)).toBeNull();
  });
});
