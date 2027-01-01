import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";

import { mockBackend } from "../../../utils/backend";

import ExploreHistoryCard from "../../../../src/page/Explore/History/ExploreHistoryCard";

import { AuthenticationProvider } from "../../../../src/context/authentication";
import { initInternationalization } from "../../../../src/context/internationalization";

const UPVOTE = 0;
const DOWNVOTE = 1;

function renderUpvotedCard(postVote) {
  const requests = mockBackend({ "POST /vote": postVote });

  render(
    <AuthenticationProvider>
      <QueryClientProvider client={new QueryClient()}>
        <ExploreHistoryCard
          fusionId="fusion-1"
          fusionPath="1.1"
          fusionIsRemoved={false}
          fusionName="Pikasaur"
          fusionReferences={[]}
          fusionVoteType={UPVOTE}
          fusionVoteAt={new Date().toISOString()}
          rowIndex={0}
        />
      </QueryClientProvider>
    </AuthenticationProvider>,
  );

  return requests;
}

// NOTE: the vote buttons come first, in this order, and only the current choice has an icon.
function getVoteButtons() {
  const [downvote, favorite, upvote] = screen.getAllByRole("button");
  return { downvote, favorite, upvote };
}

function isSelected(button) {
  return button.querySelector("svg") !== null;
}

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

  it("New choice should be sent and displayed", async () => {
    const requests = renderUpvotedCard(() => ({ status: 201 }));

    fireEvent.click(getVoteButtons().downvote);
    await waitFor(() => expect(requests).toHaveLength(1));

    expect(requests[0].body).toEqual({ fusion_id: "fusion-1", vote_type: DOWNVOTE });
    expect(isSelected(getVoteButtons().downvote)).toBe(true);
    expect(isSelected(getVoteButtons().upvote)).toBe(false);
  });

  it("Previous choice should be restored when the vote fails", async () => {
    const requests = renderUpvotedCard(() => ({ status: 500, data: {} }));

    fireEvent.click(getVoteButtons().downvote);
    expect(isSelected(getVoteButtons().downvote)).toBe(true);
    await waitFor(() => expect(isSelected(getVoteButtons().upvote)).toBe(true));

    expect(isSelected(getVoteButtons().downvote)).toBe(false);
    expect(requests).toHaveLength(1);
  });
});
