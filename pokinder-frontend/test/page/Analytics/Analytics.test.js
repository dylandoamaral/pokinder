import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";

import { mockBackend } from "../../utils/backend";

import Analytics from "../../../src/page/Analytics/Analytics";

import { AuthenticationProvider } from "../../../src/context/authentication";
import { initInternationalization } from "../../../src/context/internationalization";

const EMPTY_STATISTICS = {
  vote_count: 0,
  dislike_count: 0,
  favorite_count: 0,
  like_count: 0,
  favorite_pokemon_head: null,
  favorite_pokemon_body: null,
  favorite_creator: null,
};

const EMPTY_ANALYTICS = {
  community: {
    ...EMPTY_STATISTICS,
    account_count: 0,
    fusion_count: 0,
    creator_count: 0,
    reference_family_count: 0,
    reference_count: 0,
    reference_fusion_count: 0,
    reference_proposer_count: 0,
  },
  user: {
    ...EMPTY_STATISTICS,
    rank: 0,
    created_at: null,
    validated_reference_proposal_count: 0,
    reference_proposal_count: 0,
  },
};

beforeAll(() => initInternationalization());
beforeEach(() => localStorage.clear());

describe("Test cases for Analytics page", () => {
  it("Empty database should display zeros and no favorites", async () => {
    mockBackend({ "GET /analytics": () => ({ data: EMPTY_ANALYTICS }) });

    render(
      <AuthenticationProvider>
        <QueryClientProvider client={new QueryClient()}>
          <Analytics />
        </QueryClientProvider>
      </AuthenticationProvider>,
    );

    expect(await screen.findAllByText("Not enough data")).toHaveLength(6);
    expect(screen.getByText("Number of fusions").nextSibling.textContent).toBe("0");
    expect(screen.getByText("Collection").nextSibling.textContent).toBe("0.00%");
  });
});
