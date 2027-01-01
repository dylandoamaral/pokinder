import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";

import { mockBackend } from "../../utils/backend";
import { buildToken } from "../../utils/token";

import ExploreCard from "../../../src/page/Explore/ExploreCard";

import { AuthenticationProvider } from "../../../src/context/authentication";
import { initInternationalization } from "../../../src/context/internationalization";

const LOCKED_TEXT = "Connect to propose a reference";

function renderExploreCard() {
  mockBackend({ "GET /reference_family": () => ({ data: [] }) });

  render(
    <AuthenticationProvider>
      <QueryClientProvider client={new QueryClient()}>
        <ExploreCard fusionId="fusion-1" fusionPath="1.1" fusionName="Pikasaur" />
      </QueryClientProvider>
    </AuthenticationProvider>,
  );

  return screen.getByRole("button", { name: "Propose reference" });
}

beforeAll(() => initInternationalization());
beforeEach(() => localStorage.clear());

describe("Test cases for ExploreCard component", () => {
  it("Guest should not be able to propose a reference", () => {
    const button = renderExploreCard();

    expect(button.disabled).toBe(true);
    expect(screen.queryByText(LOCKED_TEXT)).not.toBeNull();
  });

  it("User should be able to open the reference proposal form", async () => {
    localStorage.setItem("pokinderToken", buildToken({ account_id: "1", username: "Red" }));
    const button = renderExploreCard();

    expect(screen.queryByText(LOCKED_TEXT)).toBeNull();
    fireEvent.click(button);

    expect(await screen.findByText("Family")).not.toBeNull();
  });
});
