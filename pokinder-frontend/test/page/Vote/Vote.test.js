import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MotionConfig } from "motion/react";
import { QueryClient, QueryClientProvider } from "react-query";
import { MemoryRouter } from "react-router-dom";

import { failWithNetworkError, mockBackend } from "../../utils/backend";

import Vote from "../../../src/page/Vote/Vote";

import { AuthenticationProvider } from "../../../src/context/authentication";
import { initInternationalization } from "../../../src/context/internationalization";

const UPVOTE = 0;
const DOWNVOTE = 1;
const FAVORITE = 2;

function buildFusion(index) {
  return {
    id: `fusion-${index}`,
    path: `${index}.1`,
    is_removed: false,
    head_name: "Pikachu",
    head_name_separator_index: "4",
    head_type_1: "Electric",
    head_type_2: null,
    head_pokedex_id: index,
    body_name: "Bulbasaur",
    body_name_separator_index: "4",
    body_type_1: "Grass",
    body_type_2: "Poison",
    body_pokedex_id: 1,
    creators: [],
    references: [],
  };
}

async function renderVote({ postVote = () => ({ status: 201 }), reducedMotion = "never" } = {}) {
  const requests = mockBackend({
    "GET /fusion/draw": () => ({ data: Array.from({ length: 30 }, (_, i) => buildFusion(i + 1)) }),
    "GET /account/check": () => ({}),
    "POST /vote": postVote,
  });

  const view = render(
    <AuthenticationProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MotionConfig reducedMotion={reducedMotion}>
          <MemoryRouter>
            <Vote />
          </MemoryRouter>
        </MotionConfig>
      </QueryClientProvider>
    </AuthenticationProvider>,
  );
  await screen.findByText("#1.1");

  const getVotes = () =>
    requests.filter(({ route }) => route === "POST /vote").map(({ body }) => body);

  return { ...view, requests, getVotes };
}

// NOTE: votes are ignored during a short delay after the previous one.
async function waitBetweenVotes() {
  await new Promise((resolve) => setTimeout(resolve, 300));
}

beforeAll(() => initInternationalization());
beforeEach(() => localStorage.clear());

describe("Test cases for Vote page", () => {
  it.each([
    { label: "Upvote", key: "ArrowRight", voteType: UPVOTE },
    { label: "Downvote", key: "ArrowLeft", voteType: DOWNVOTE },
    { label: "Favorite", key: "ArrowUp", voteType: FAVORITE },
  ])(
    "$label should be sent for the displayed fusion by button then by keyboard",
    async ({ label, key, voteType }) => {
      const { getVotes } = await renderVote();

      await waitBetweenVotes();
      fireEvent.click(screen.getByLabelText(label));
      await waitFor(() => expect(getVotes()).toHaveLength(1));
      await waitBetweenVotes();
      fireEvent.keyDown(window, { key });
      await waitFor(() => expect(getVotes()).toHaveLength(2));

      expect(getVotes()).toEqual([
        { fusion_id: "fusion-1", vote_type: voteType },
        { fusion_id: "fusion-2", vote_type: voteType },
      ]);
    },
  );

  it("Double click should vote once and not skip the next fusion", async () => {
    const { getVotes } = await renderVote();

    await waitBetweenVotes();
    fireEvent.click(screen.getByLabelText("Upvote"));
    fireEvent.click(screen.getByLabelText("Upvote"));
    await waitFor(() => expect(getVotes()).not.toHaveLength(0));
    await waitBetweenVotes();

    expect(getVotes()).toHaveLength(1);
    // NOTE: only the focused fusion has a link.
    expect(screen.getByRole("link", { name: "Pikachu and Bulbasaur fusion" }).href).toContain(
      "/2.1/",
    );
  });

  // NOTE: the vote is sent at the end of the swipe animation, which doesn't play in this case.
  it("Vote should be sent when the user prefers reduced motion", async () => {
    const { getVotes } = await renderVote({ reducedMotion: "always" });

    await waitBetweenVotes();
    fireEvent.click(screen.getByLabelText("Upvote"));
    await waitFor(() => expect(getVotes()).toHaveLength(1));

    expect(getVotes()).toEqual([{ fusion_id: "fusion-1", vote_type: UPVOTE }]);
  });

  it("Reload should continue after the last voted fusion without drawing again", async () => {
    const { getVotes, unmount } = await renderVote();
    await waitBetweenVotes();
    fireEvent.click(screen.getByLabelText("Upvote"));
    await waitFor(() => expect(getVotes()).toHaveLength(1));
    unmount();

    const { getVotes: getVotesAfterReload, requests } = await renderVote();
    await waitBetweenVotes();
    fireEvent.click(screen.getByLabelText("Upvote"));
    await waitFor(() => expect(getVotesAfterReload()).toHaveLength(1));

    expect(getVotesAfterReload()).toEqual([{ fusion_id: "fusion-2", vote_type: UPVOTE }]);
    expect(requests.map(({ route }) => route)).not.toContain("GET /fusion/draw");
  });

  it.each([
    { name: "network error", fail: failWithNetworkError },
    { name: "rate limit", fail: () => ({ status: 429, data: {} }) },
  ])("Vote should be sent again after a $name", async ({ fail }) => {
    let isFailing = true;
    const { getVotes } = await renderVote({
      postVote: () => (isFailing ? fail() : { status: 201 }),
    });

    await waitBetweenVotes();
    fireEvent.click(screen.getByLabelText("Upvote"));
    await waitFor(() => expect(getVotes()).toHaveLength(1));
    isFailing = false;
    await waitFor(() => expect(getVotes()).toHaveLength(2), { timeout: 2000 });

    const vote = { fusion_id: "fusion-1", vote_type: UPVOTE };
    expect(getVotes()).toEqual([vote, vote]);
  });
});
