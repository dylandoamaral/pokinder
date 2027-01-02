import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";

import { MAXIMUM_LIMIT } from "../../../src/api/pokinder";

import { mockLayout } from "../../utils/layout";

import ExploreCardsGrid from "../../../src/page/Explore/ExploreCardsGrid";

import { ThemeProvider } from "../../../src/context/theme";

const FILTERS = {};
const COUNT = 1000;

function buildLoadItems() {
  return vi.fn(async (_, limit, offset) =>
    Array.from({ length: limit }, (_, index) => `Card ${offset + index}`),
  );
}

function renderGrid(loadItems) {
  return render(
    <ThemeProvider>
      <QueryClientProvider client={new QueryClient()}>
        <ExploreCardsGrid
          filters={FILTERS}
          loadItems={loadItems}
          loadItemsCount={async () => COUNT}
          renderCard={(data) => <div key={data}>{data}</div>}
        />
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

beforeEach(() => mockLayout());
afterEach(() => vi.restoreAllMocks());

describe("Test cases for ExploreCardsGrid", () => {
  it("Cards should be requested again on the next scroll after an error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const loadItems = buildLoadItems();
    loadItems.mockRejectedValueOnce(new Error("Unavailable"));

    const { container } = renderGrid(loadItems);
    await waitFor(() => expect(loadItems).toHaveBeenCalledTimes(1));
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(loadItems).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Card 0")).toBeNull();

    const list = container.querySelector("[style*='overflow: auto']");
    Object.defineProperty(list, "scrollHeight", { value: 100000 });
    fireEvent.scroll(list, { target: { scrollTop: 300 } });

    expect(await screen.findByText("Card 0")).toBeTruthy();
  });

  it.each([
    { screenName: "Full HD", width: 1920, height: 1080 },
    { screenName: "4K", width: 3840, height: 2160 },
  ])(
    "$screenName screen should be filled without exceeding the maximum limit",
    async ({ width, height }) => {
      mockLayout({ width, height });
      const loadItems = buildLoadItems();

      renderGrid(loadItems);
      await screen.findByText("Card 0");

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
