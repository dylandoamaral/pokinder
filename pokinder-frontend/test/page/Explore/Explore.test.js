import { act, render, screen, waitFor } from "@testing-library/react";
import i18n from "i18next";
import { QueryClient, QueryClientProvider } from "react-query";
import { MemoryRouter } from "react-router-dom";

import { mockBackend } from "../../utils/backend";
import { mockLayout } from "../../utils/layout";

import Explore from "../../../src/page/Explore/Explore";

import { AuthenticationProvider } from "../../../src/context/authentication";
import { initInternationalization } from "../../../src/context/internationalization";
import { ThemeProvider } from "../../../src/context/theme";

const FUSION = {
  fusion_id: "fusion-1",
  fusion_path: "25.1",
  fusion_is_removed: false,
  fusion_head_name: "Pikachu",
  fusion_head_name_separator_index: "4",
  fusion_body_name: "Bulbasaur",
  fusion_body_name_separator_index: "4",
  fusion_references: [],
};

beforeAll(() => initInternationalization());
beforeEach(() => mockLayout());
afterEach(async () => {
  vi.restoreAllMocks();
  await act(() => i18n.changeLanguage("en"));
});

describe("Test cases for Explore", () => {
  it.each([
    {
      mode: "ranking",
      routes: {
        "GET /explore/fusion/count": () => ({ data: 1 }),
        "GET /explore/ranking": () => ({
          data: [{ ...FUSION, fusion_rank: 1, fusion_score: 100, fusion_vote_count: 5 }],
        }),
      },
    },
    {
      mode: "reference",
      routes: {
        "GET /explore/reference/count": () => ({
          data: [{ reference_family_name: "Nintendo", count: 1 }],
        }),
        "GET /explore/reference/card": () => ({
          data: [
            {
              ...FUSION,
              reference_name: "Mario",
              reference_link: "https://example.com",
              reference_proposer_name: "Red",
            },
          ],
        }),
      },
    },
  ])(
    "$mode cards and scroll position should be kept when the language changes",
    async ({ mode, routes }) => {
      const requests = mockBackend({ ...routes, "GET /reference_family": () => ({ data: [] }) });
      const getCardRequests = () => requests.filter(({ route }) => route.includes("/explore/"));

      const { container } = render(
        <ThemeProvider>
          <AuthenticationProvider>
            <QueryClientProvider client={new QueryClient()}>
              <MemoryRouter initialEntries={[`/explore?mode=${mode}`]}>
                <Explore />
              </MemoryRouter>
            </QueryClientProvider>
          </AuthenticationProvider>
        </ThemeProvider>,
      );
      await screen.findByText("25.1");
      const list = container.querySelector("[style*='overflow: auto']");
      expect(getCardRequests()).toHaveLength(2);

      await act(() => i18n.changeLanguage("fr"));
      await waitFor(() => expect(screen.getAllByText("Classement").length).toBeGreaterThan(0));
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

      expect(screen.getByText("25.1")).toBeTruthy();
      expect(container.querySelector("[style*='overflow: auto']")).toBe(list);
      expect(getCardRequests()).toHaveLength(2);
    },
  );
});
