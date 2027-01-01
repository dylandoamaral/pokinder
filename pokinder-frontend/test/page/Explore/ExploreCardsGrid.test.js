import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";

import { mockLayout } from "../../utils/layout";

import ExploreCardsGrid from "../../../src/page/Explore/ExploreCardsGrid";

import { ThemeProvider } from "../../../src/context/theme";

const FILTERS = {};

beforeEach(() => mockLayout());
afterEach(() => vi.restoreAllMocks());

describe("Test cases for ExploreCardsGrid", () => {
  it("Cards should be requested again on the next scroll after an error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const loadItems = vi.fn(async (_, limit, offset) =>
      Array.from({ length: limit }, (_, index) => `Card ${offset + index}`),
    );
    loadItems.mockRejectedValueOnce(new Error("Unavailable"));

    const { container } = render(
      <ThemeProvider>
        <QueryClientProvider client={new QueryClient()}>
          <ExploreCardsGrid
            filters={FILTERS}
            loadItems={loadItems}
            loadItemsCount={async () => 1000}
            renderCard={(data) => <div key={data}>{data}</div>}
          />
        </QueryClientProvider>
      </ThemeProvider>,
    );
    await waitFor(() => expect(loadItems).toHaveBeenCalledTimes(1));
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(loadItems).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Card 0")).toBeNull();

    const list = container.querySelector("[style*='overflow: auto']");
    Object.defineProperty(list, "scrollHeight", { value: 100000 });
    fireEvent.scroll(list, { target: { scrollTop: 300 } });

    expect(await screen.findByText("Card 0")).toBeTruthy();
  });
});
