import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";

import { MAXIMUM_LIMIT } from "../../../../src/api/pokinder";

import { mockBackend } from "../../../utils/backend";
import { mockLayout } from "../../../utils/layout";

import ExploreReferenceCards from "../../../../src/page/Explore/Reference/ExploreReferenceCards";

import { AuthenticationProvider } from "../../../../src/context/authentication";
import { initInternationalization } from "../../../../src/context/internationalization";
import { ThemeProvider } from "../../../../src/context/theme";

const FILTERS = {};

function buildReference(index) {
  return {
    fusion_id: `fusion-${index}`,
    fusion_path: `${index}.1`,
    fusion_is_removed: false,
    fusion_head_name: "Pikachu",
    fusion_head_name_separator_index: "4",
    fusion_body_name: "Bulbasaur",
    fusion_body_name_separator_index: "4",
    fusion_references: [],
    reference_name: `Reference ${index}`,
    reference_link: "https://example.com",
    reference_proposer_name: "Red",
  };
}

beforeAll(() => initInternationalization());
beforeEach(() => mockLayout());
afterEach(() => vi.restoreAllMocks());

function buildReferences({ parameters }) {
  return {
    data: Array.from({ length: Number(parameters.limit) }, (_, index) =>
      buildReference(Number(parameters.offset) + index),
    ),
  };
}

function renderReferences() {
  return render(
    <ThemeProvider>
      <AuthenticationProvider>
        <QueryClientProvider client={new QueryClient()}>
          <ExploreReferenceCards filters={FILTERS} />
        </QueryClientProvider>
      </AuthenticationProvider>
    </ThemeProvider>,
  );
}

describe("Test cases for ExploreReferenceCards", () => {
  it("Cards should be requested again on the next scroll after an error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let isAvailable = false;
    const requests = mockBackend({
      "GET /explore/reference/count": () => ({
        data: Array.from({ length: 50 }, (_, index) => ({
          reference_family_name: `Family ${index}`,
          count: 1,
        })),
      }),
      "GET /explore/reference/card": ({ parameters }) =>
        isAvailable ? buildReferences({ parameters }) : { status: 500 },
    });
    const getReferenceRequests = () =>
      requests.filter(({ route }) => route === "GET /explore/reference/card");

    const { container } = renderReferences();
    await waitFor(() => expect(getReferenceRequests()).toHaveLength(1));
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(getReferenceRequests()).toHaveLength(1);
    expect(screen.queryByText("Reference 0")).toBeNull();

    isAvailable = true;
    const list = container.querySelector("[style*='overflow: auto']");
    Object.defineProperty(list, "scrollHeight", { value: 100000 });
    fireEvent.scroll(list, { target: { scrollTop: 400 } });

    expect(await screen.findByText("Reference 0")).toBeTruthy();
  });

  it("Only the visible cards of a large family should be mounted", async () => {
    mockLayout({ width: 3840, height: 2160 });
    const requests = mockBackend({
      "GET /explore/reference/count": () => ({
        data: [
          { reference_family_name: "Nintendo", count: 1 },
          { reference_family_name: "Sega", count: 2000 },
        ],
      }),
      "GET /explore/reference/card": buildReferences,
    });

    renderReferences();

    expect(await screen.findByText("Reference 0")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Nintendo" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Sega" })).toBeTruthy();
    const amountMounted = screen.getAllByText(/^Reference \d+$/).length;
    expect(amountMounted).toBeGreaterThan(50);
    expect(amountMounted).toBeLessThan(300);
    requests
      .filter(({ route }) => route === "GET /explore/reference/card")
      .reduce((expectedOffset, { parameters }) => {
        expect(Number(parameters.limit)).toBeLessThanOrEqual(MAXIMUM_LIMIT);
        expect(Number(parameters.offset)).toBe(expectedOffset);
        return expectedOffset + Number(parameters.limit);
      }, 0);
  });
});
