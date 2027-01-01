import { render, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";

import { MAXIMUM_LIMIT } from "../../../src/api/pokinder";

import ExploreCardsGrid from "../../../src/page/Explore/ExploreCardsGrid";

import { ThemeProvider } from "../../../src/context/theme";

const FILTERS = {};
const COUNT = 1000;

function mockScreenSize(width, height) {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width, height });
}

afterEach(() => vi.restoreAllMocks());

describe("Test cases for ExploreCardsGrid", () => {
  it.each([
    { screenName: "Full HD", width: 1920, height: 1080 },
    { screenName: "4K", width: 3840, height: 2160 },
  ])(
    "$screenName screen should be filled without exceeding the maximum limit",
    async ({ width, height }) => {
      mockScreenSize(width, height);
      const loadItems = vi.fn(async (_, limit, offset) =>
        Array.from({ length: limit }, (_, index) => ({ id: index + offset })),
      );

      const { container } = render(
        <ThemeProvider>
          <QueryClientProvider client={new QueryClient()}>
            <ExploreCardsGrid
              filters={FILTERS}
              loadItems={loadItems}
              loadItemsCount={async () => COUNT}
              renderCard={({ id }) => <span key={id} data-card={id} />}
            />
          </QueryClientProvider>
        </ThemeProvider>,
      );
      await waitFor(() => expect(container.querySelector("[data-card='0']")).not.toBeNull());

      const requests = loadItems.mock.calls.map(([, limit, offset]) => ({ limit, offset }));
      expect(Math.max(...requests.map(({ limit }) => limit))).toBeLessThanOrEqual(MAXIMUM_LIMIT);
      // NOTE: the requests follow each other, otherwise some cards would be missing or loaded twice.
      requests.reduce((expectedOffset, { limit, offset }) => {
        expect(offset).toBe(expectedOffset);
        return offset + limit;
      }, 0);
    },
  );
});
