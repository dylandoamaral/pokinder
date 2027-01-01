import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";
import { MemoryRouter } from "react-router-dom";

import { mockBackend } from "../../utils/backend";
import { buildToken } from "../../utils/token";

import Admin from "../../../src/page/Admin/Admin";

import { AuthenticationProvider } from "../../../src/context/authentication";
import { initInternationalization } from "../../../src/context/internationalization";
import { ThemeProvider } from "../../../src/context/theme";

const ADMIN_TOKEN = buildToken({ account_id: "admin-id", username: "Oak", role: "ADMIN" });
const PENDING = "0";

function buildProposal(index) {
  return {
    id: `proposal-${index}`,
    reference_name: `Reference ${index}`,
    reference_family_name: "Nintendo",
    proposer: { username: "Red" },
    fusion: { id: `fusion-${index}`, path: `${index}.1`, references: [] },
  };
}

function renderAdmin(proposals) {
  const requests = mockBackend({
    "GET /reference_proposal": ({ parameters }) => {
      const offset = Number(parameters.offset);
      return { data: proposals.slice(offset, offset + Number(parameters.limit)) };
    },
    "POST /reference_proposal/refuse": ({ body }) => {
      const index = proposals.findIndex(({ id }) => id === body.reference_proposal_id);
      proposals.splice(index, 1);
      return { status: 201 };
    },
  });

  render(
    <ThemeProvider>
      <AuthenticationProvider>
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter>
            <Admin />
          </MemoryRouter>
        </QueryClientProvider>
      </AuthenticationProvider>
    </ThemeProvider>,
  );

  return requests;
}

function getDisplayedReferences() {
  return screen.queryAllByText(/^Reference \d+$/).map((element) => element.textContent);
}

function scrollToTheEnd() {
  fireEvent.scroll(screen.getByRole("main"));
}

beforeAll(() => initInternationalization());
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("pokinderToken", ADMIN_TOKEN);
});

describe("Test cases for Admin page", () => {
  it("Scroll should load the pending proposals until the last one", async () => {
    const proposals = Array.from({ length: 150 }, (_, i) => buildProposal(i));
    const requests = renderAdmin(proposals);
    await waitFor(() => expect(getDisplayedReferences()).toHaveLength(100));

    scrollToTheEnd();
    await waitFor(() => expect(getDisplayedReferences()).toHaveLength(150));
    scrollToTheEnd();

    expect(new Set(getDisplayedReferences()).size).toBe(150);
    expect(requests.map(({ parameters }) => parameters)).toMatchObject([
      { offset: "0", statuses: PENDING },
      { offset: "100", statuses: PENDING },
    ]);
  });

  it("Refused proposal should disappear without loading a page twice", async () => {
    // NOTE: once a proposal is refused, the first page is not full anymore.
    const proposals = Array.from({ length: 100 }, (_, i) => buildProposal(i));
    const requests = renderAdmin(proposals);
    await waitFor(() => expect(getDisplayedReferences()).toHaveLength(100));
    scrollToTheEnd();
    await waitFor(() => expect(requests).toHaveLength(2));

    fireEvent.click(screen.getAllByRole("button", { name: "Refuse" })[0]);
    const reason = await screen.findByRole("combobox");
    fireEvent.keyDown(reason, { key: "ArrowDown" });
    fireEvent.click(await screen.findByText("The reference doesn't exist."));
    fireEvent.click(screen.getByRole("button", { name: "Refuse proposal" }));
    await waitFor(() => expect(getDisplayedReferences()).toHaveLength(99));

    expect(getDisplayedReferences()).not.toContain("Reference 0");
    const offsets = requests
      .filter(({ route }) => route === "GET /reference_proposal")
      .map(({ parameters }) => parameters.offset);
    expect(offsets).toEqual(["0", "100", "0"]);
  });
});
