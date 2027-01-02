import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";

import { mockBackend } from "../../../utils/backend";

import ExploreHistoryCard from "../../../../src/page/Explore/History/ExploreHistoryCard";

import { AuthenticationProvider } from "../../../../src/context/authentication";
import { initInternationalization } from "../../../../src/context/internationalization";

const DOWNVOTE = 1;

function getPressedButtons() {
  return screen.getAllByRole("button", { pressed: true }).map((button) => button.ariaLabel);
}

beforeAll(() => initInternationalization());

describe("Test cases for ExploreHistoryCard", () => {
  it("Vote buttons should be named and expose the current vote", () => {
    mockBackend({ "POST /vote": () => ({ status: 201 }) });
    render(
      <AuthenticationProvider>
        <QueryClientProvider client={new QueryClient()}>
          <ExploreHistoryCard
            fusionId="fusion-1"
            fusionPath="25.1"
            fusionIsRemoved={false}
            fusionName="Pikasaur"
            fusionReferences={[]}
            fusionVoteType={DOWNVOTE}
            fusionVoteAt="2025-01-01T00:00:00Z"
            rowIndex={0}
          />
        </QueryClientProvider>
      </AuthenticationProvider>,
    );

    expect(getPressedButtons()).toEqual(["Downvote"]);

    fireEvent.click(screen.getByRole("button", { name: "Favorite" }));

    expect(getPressedButtons()).toEqual(["Favorite"]);
    expect(screen.getByRole("button", { name: "Upvote", pressed: false })).toBeTruthy();
  });
});
