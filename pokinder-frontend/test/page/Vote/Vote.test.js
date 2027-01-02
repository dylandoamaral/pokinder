import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MotionConfig } from "motion/react";
import { QueryClient, QueryClientProvider } from "react-query";
import { MemoryRouter } from "react-router-dom";

import { failWithNetworkError, mockBackend } from "../../utils/backend";
import { buildToken } from "../../utils/token";

import Vote from "../../../src/page/Vote/Vote";

import { AuthenticationProvider } from "../../../src/context/authentication";
import { initInternationalization } from "../../../src/context/internationalization";

const UPVOTE = 0;
const DOWNVOTE = 1;
const FAVORITE = 2;
const GUEST_TOKEN = "1b4e28ba-2fa1-4d3b-a3f5-ef19b5a7633b";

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

function buildFusions(length) {
  return Array.from({ length }, (_, i) => buildFusion(i + 1));
}

async function renderVote({
  draw = () => ({ data: buildFusions(30) }),
  postVote = () => ({ status: 201 }),
  firstText = "#1.1",
  reducedMotion = "never",
} = {}) {
  const requests = mockBackend({
    "GET /fusion/draw": draw,
    "GET /account/check": () => ({}),
    "POST /vote": postVote,
    "GET /reference_family": () => ({ data: [] }),
  });

  const view = render(
    <AuthenticationProvider>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <MotionConfig reducedMotion={reducedMotion}>
          <MemoryRouter>
            <Vote />
          </MemoryRouter>
        </MotionConfig>
      </QueryClientProvider>
    </AuthenticationProvider>,
  );
  await screen.findByText(firstText);

  const getVotes = () =>
    requests.filter(({ route }) => route === "POST /vote").map(({ body }) => body);

  return { ...view, requests, getVotes };
}

// Build a route answering with each of the given responses, then with the last one.
function answerInOrder(...responses) {
  return () => (responses.length > 1 ? responses.shift() : responses[0]);
}

function undoLastVote() {
  fireEvent.keyDown(window, { key: "z", ctrlKey: true });
}

function redoLastVote() {
  fireEvent.keyDown(window, { key: "y", ctrlKey: true });
}

// NOTE: votes are ignored during a short delay after the previous one.
async function waitBetweenVotes() {
  await new Promise((resolve) => setTimeout(resolve, 300));
}

// NOTE: only the focused fusion has a link.
async function waitForFocusedFusion(path) {
  await waitFor(() =>
    expect(screen.getByRole("link", { name: "Pikachu and Bulbasaur fusion" }).href).toContain(
      `/${path}/`,
    ),
  );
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
    await waitForFocusedFusion("2.1");
  });

  it.each([{ reducedMotion: "never" }, { reducedMotion: "always" }])(
    "Last fusion should come back to change its vote when reduced motion is $reducedMotion",
    async ({ reducedMotion }) => {
      const { getVotes } = await renderVote({ reducedMotion });
      await waitBetweenVotes();
      fireEvent.click(screen.getByLabelText("Upvote"));
      await waitFor(() => expect(getVotes()).toHaveLength(1));
      await waitBetweenVotes();

      undoLastVote();
      await waitForFocusedFusion("1.1");
      await waitBetweenVotes();
      expect(getVotes()).toHaveLength(1);

      fireEvent.click(screen.getByLabelText("Downvote"));
      await waitFor(() => expect(getVotes()).toHaveLength(2));
      await waitBetweenVotes();
      fireEvent.click(screen.getByLabelText("Favorite"));
      await waitFor(() => expect(getVotes()).toHaveLength(3));

      expect(getVotes()).toEqual([
        { fusion_id: "fusion-1", vote_type: UPVOTE },
        { fusion_id: "fusion-1", vote_type: DOWNVOTE },
        { fusion_id: "fusion-2", vote_type: FAVORITE },
      ]);
    },
  );

  it("Changing the last vote should be ignored until there is one", async () => {
    const { getVotes } = await renderVote();

    await waitBetweenVotes();
    undoLastVote();
    await waitBetweenVotes();
    await waitForFocusedFusion("1.1");
    fireEvent.click(screen.getByLabelText("Upvote"));
    await waitFor(() => expect(getVotes()).toHaveLength(1));

    expect(getVotes()).toEqual([{ fusion_id: "fusion-1", vote_type: UPVOTE }]);
  });

  it("Changing the last vote should not block the page without fusion left", async () => {
    const { getVotes } = await renderVote({
      draw: answerInOrder({ data: [buildFusion(1)] }, { data: [] }, { data: [buildFusion(2)] }),
    });
    await waitBetweenVotes();
    fireEvent.click(screen.getByLabelText("Upvote"));
    await screen.findByText(/all caught up/);
    await waitBetweenVotes();

    undoLastVote();
    fireEvent.click(screen.getByText("Try again"));
    await screen.findByText("#2.1");
    await waitBetweenVotes();
    fireEvent.click(screen.getByLabelText("Upvote"));

    await waitFor(() => expect(getVotes()).toHaveLength(2));
  });

  it("Fusions brought back should be passed again without changing their votes", async () => {
    const { getVotes } = await renderVote();
    for (const amount of [1, 2]) {
      await waitBetweenVotes();
      fireEvent.click(screen.getByLabelText("Upvote"));
      await waitFor(() => expect(getVotes()).toHaveLength(amount));
    }
    for (const path of ["2.1", "1.1"]) {
      await waitBetweenVotes();
      undoLastVote();
      await waitForFocusedFusion(path);
    }

    for (const path of ["2.1", "3.1"]) {
      await waitBetweenVotes();
      redoLastVote();
      await waitForFocusedFusion(path);
    }

    await waitBetweenVotes();
    expect(getVotes()).toHaveLength(2);
  });

  it("Fusion without a vote should not be passed", async () => {
    const { getVotes } = await renderVote();
    await waitBetweenVotes();
    fireEvent.click(screen.getByLabelText("Upvote"));
    await waitFor(() => expect(getVotes()).toHaveLength(1));
    await waitBetweenVotes();
    undoLastVote();
    await waitForFocusedFusion("1.1");
    await waitBetweenVotes();
    fireEvent.click(screen.getByLabelText("Downvote"));
    await waitFor(() => expect(getVotes()).toHaveLength(2));

    await waitBetweenVotes();
    redoLastVote();
    await waitBetweenVotes();

    await waitForFocusedFusion("2.1");
    expect(getVotes()).toHaveLength(2);
  });

  it("New vote of a fusion should wait for the previous one to be stored", async () => {
    let storePreviousVote;
    const previousVote = new Promise((resolve) => (storePreviousVote = resolve));
    const { getVotes } = await renderVote({ postVote: answerInOrder(previousVote, {}) });

    await waitBetweenVotes();
    fireEvent.click(screen.getByLabelText("Upvote"));
    await waitFor(() => expect(getVotes()).toHaveLength(1));
    await waitBetweenVotes();
    undoLastVote();
    await waitForFocusedFusion("1.1");
    await waitBetweenVotes();
    fireEvent.click(screen.getByLabelText("Downvote"));
    await waitForFocusedFusion("2.1");
    await waitBetweenVotes();
    expect(getVotes()).toHaveLength(1);

    storePreviousVote({ status: 201 });
    await waitFor(() => expect(getVotes()).toHaveLength(2));
    expect(getVotes()[1]).toEqual({ fusion_id: "fusion-1", vote_type: DOWNVOTE });
  });

  it("Fusion should be votable again after a failed vote", async () => {
    const { getVotes } = await renderVote({ postVote: answerInOrder({ status: 500 }, {}) });

    await waitBetweenVotes();
    fireEvent.click(screen.getByLabelText("Upvote"));
    await waitFor(() => expect(getVotes()).toHaveLength(1));
    await waitBetweenVotes();
    undoLastVote();
    await waitForFocusedFusion("1.1");
    await waitBetweenVotes();
    fireEvent.click(screen.getByLabelText("Upvote"));
    await waitFor(() => expect(getVotes()).toHaveLength(2));

    expect(getVotes()[1]).toEqual({ fusion_id: "fusion-1", vote_type: UPVOTE });
  });

  it("User should be able to open the reference proposal form", async () => {
    localStorage.setItem("pokinderToken", buildToken({ account_id: "1", username: "Red" }));
    await renderVote();

    fireEvent.click(screen.getByRole("button", { name: "Propose reference" }));

    expect(await screen.findByText("Family")).not.toBeNull();
  });

  it("Guest should not be able to propose a reference", async () => {
    await renderVote();

    expect(screen.getByRole("button", { name: "Propose reference" }).disabled).toBe(true);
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

  it("Last fusion should be voted then replaced by a message until new ones are found", async () => {
    const nothing = { data: [] };
    const { getVotes } = await renderVote({
      draw: answerInOrder({ data: buildFusions(2) }, nothing, nothing, { data: [buildFusion(3)] }),
    });

    await waitBetweenVotes();
    fireEvent.click(screen.getByLabelText("Upvote"));
    await waitFor(() => expect(getVotes()).toHaveLength(1));
    await waitBetweenVotes();
    fireEvent.click(screen.getByLabelText("Downvote"));
    await screen.findByText(/all caught up/);

    fireEvent.click(screen.getByText("Try again"));
    await screen.findByText("#3.1");
    await waitBetweenVotes();
    fireEvent.click(screen.getByLabelText("Favorite"));
    await waitFor(() => expect(getVotes()).toHaveLength(3));

    expect(getVotes()).toEqual([
      { fusion_id: "fusion-1", vote_type: UPVOTE },
      { fusion_id: "fusion-2", vote_type: DOWNVOTE },
      { fusion_id: "fusion-3", vote_type: FAVORITE },
    ]);
  });

  it("Fusions drawn again should be displayed once", async () => {
    const { getVotes } = await renderVote({
      draw: answerInOrder({ data: buildFusions(2) }, { data: buildFusions(3) }),
    });

    for (const amount of [1, 2, 3]) {
      await waitBetweenVotes();
      fireEvent.click(screen.getByLabelText("Upvote"));
      await waitFor(() => expect(getVotes()).toHaveLength(amount));
    }

    expect(getVotes().map(({ fusion_id }) => fusion_id)).toEqual([
      "fusion-1",
      "fusion-2",
      "fusion-3",
    ]);
  });

  it("Drawing only known fusions should not stop the votes nor draw in a loop", async () => {
    const { getVotes, requests } = await renderVote({ draw: () => ({ data: buildFusions(2) }) });
    const countDraws = () => requests.filter(({ route }) => route === "GET /fusion/draw").length;

    await waitBetweenVotes();
    fireEvent.click(screen.getByLabelText("Upvote"));
    await waitFor(() => expect(getVotes()).toHaveLength(1));
    await waitBetweenVotes();
    fireEvent.click(screen.getByLabelText("Upvote"));
    await screen.findByText(/all caught up/);
    await waitBetweenVotes();

    expect(getVotes()).toHaveLength(2);
    // NOTE: the first draw, then one for each vote.
    expect(countDraws()).toBe(3);
  });

  it("Remaining fusions should stay votable when the next draw fails", async () => {
    const { getVotes } = await renderVote({
      draw: answerInOrder({ data: buildFusions(2) }, { status: 500 }),
    });

    await waitBetweenVotes();
    fireEvent.click(screen.getByLabelText("Upvote"));
    await waitFor(() => expect(getVotes()).toHaveLength(1));
    await waitBetweenVotes();

    fireEvent.click(screen.getByLabelText("Upvote"));
    await screen.findByText(/API is down/);
    expect(getVotes()).toHaveLength(2);
  });

  it("Account without any fusion left should see a message", async () => {
    await renderVote({ draw: () => ({ data: [] }), firstText: /all caught up/ });
  });

  it.each([
    { name: "missing fusions", carousel: JSON.stringify([...buildFusions(10), null]), queue: "[]" },
    { name: "an invalid queue", carousel: JSON.stringify(buildFusions(11)), queue: "[null]" },
    { name: "an invalid JSON", carousel: "[", queue: "[]" },
  ])("Saved carousel with $name should be ignored", async ({ carousel, queue }) => {
    localStorage.setItem("pokinderGuestToken", GUEST_TOKEN);
    localStorage.setItem(`pokinderVoteDate=>${GUEST_TOKEN}`, Date.now());
    localStorage.setItem(`pokinderVoteCarousselFusions=>${GUEST_TOKEN}`, carousel);
    localStorage.setItem(`pokinderVoteFusions=>${GUEST_TOKEN}`, queue);

    const { requests } = await renderVote();

    expect(requests.map(({ route }) => route)).toContain("GET /fusion/draw");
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
