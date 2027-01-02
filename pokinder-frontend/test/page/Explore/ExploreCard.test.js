import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";

import { mockBackend } from "../../utils/backend";
import { buildToken } from "../../utils/token";

import ExploreCard from "../../../src/page/Explore/ExploreCard";

import { AuthenticationProvider } from "../../../src/context/authentication";
import { initInternationalization } from "../../../src/context/internationalization";

const LOCKED_TEXT = "Connect to propose a reference";

function renderExploreCard(properties = {}) {
  mockBackend({ "GET /reference_family": () => ({ data: [] }) });

  render(
    <AuthenticationProvider>
      <QueryClientProvider client={new QueryClient()}>
        <ExploreCard fusionId="fusion-1" fusionPath="1.1" fusionName="Pikasaur" {...properties} />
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

  it.each([
    { name: "current", path: "1.1", isRemoved: false },
    { name: "removed", path: "1.1a", isRemoved: true },
  ])("Information of a $name fusion should be an external link", ({ path, isRemoved }) => {
    renderExploreCard({ fusionPath: path, fusionIsRemoved: isRemoved });
    const link = screen.getByRole("link", { name: "More information" });

    expect(link.href).toBe("https://www.fusiondex.org/sprite/pif/1.1/");
    expect(link.target).toBe("_blank");
    expect(link.rel).toContain("noopener");
  });

  it("Only the visible side of the card should be reachable", () => {
    renderExploreCard();
    const card = screen.getByRole("button", { name: "Pikasaur" });
    const link = screen.getByRole("link", { name: "More information" });
    expect(card.getAttribute("aria-expanded")).toBe("false");
    expect(link.closest("[inert]")).not.toBeNull();

    fireEvent.click(card);

    expect(card.getAttribute("aria-expanded")).toBe("true");
    expect(link.closest("[inert]")).toBeNull();
    expect(screen.getByText("Pikasaur").closest("[inert]")).not.toBeNull();
  });
});
