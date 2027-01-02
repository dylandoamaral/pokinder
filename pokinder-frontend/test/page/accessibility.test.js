import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";
import { RouterProvider, createMemoryRouter } from "react-router-dom";

import { findAccessibilityProblems } from "../utils/accessibility";
import { mockBackend } from "../utils/backend";
import { mockLayout } from "../utils/layout";
import { resizeScreen } from "../utils/screen";
import { buildToken } from "../utils/token";

import Admin from "../../src/page/Admin/Admin";
import Analytics from "../../src/page/Analytics/Analytics";
import Explore from "../../src/page/Explore/Explore";
import ForgotPassword from "../../src/page/ForgotPassword/ForgotPassword";
import LogIn from "../../src/page/LogIn/LogIn";
import NewPassword from "../../src/page/NewPassword/NewPassword";
import NotFound from "../../src/page/NotFound/NotFound";
import Proposals from "../../src/page/Proposals/Proposals";
import Settings from "../../src/page/Settings/Settings";
import SignUp from "../../src/page/SignUp/SignUp";
import Vote from "../../src/page/Vote/Vote";

import Layout from "../../src/component/organism/Layout/Layout";

import { AuthenticationProvider } from "../../src/context/authentication";
import { initInternationalization } from "../../src/context/internationalization";
import { ThemeProvider } from "../../src/context/theme";

const ADMIN_TOKEN = buildToken({ account_id: "admin-id", username: "Oak", role: "ADMIN" });

const FUSION = {
  id: "fusion-1",
  path: "25.1",
  is_removed: false,
  head_name: "Pikachu",
  head_name_separator_index: "4",
  head_type_1: "Electric",
  head_type_2: null,
  head_pokedex_id: 25,
  body_name: "Bulbasaur",
  body_name_separator_index: "4",
  body_type_1: "Grass",
  body_type_2: "Poison",
  body_pokedex_id: 1,
  creators: [{ name: "Arita" }],
  references: [{ name: "Mario", family_name: "Nintendo", source: "https://example.com" }],
};

const CARD = {
  fusion_id: "fusion-1",
  fusion_path: "25.1",
  fusion_is_removed: false,
  fusion_head_name: "Pikachu",
  fusion_head_name_separator_index: "4",
  fusion_head_type_1: "Electric",
  fusion_body_name: "Bulbasaur",
  fusion_body_name_separator_index: "4",
  fusion_body_type_1: "Grass",
  fusion_references: [],
  fusion_rank: 1,
  fusion_score: 90,
  fusion_vote_count: 10,
  vote_type: 0,
  vote_created_at: "2025-01-01T00:00:00Z",
  reference_name: "Mario",
  reference_link: "https://example.com",
  reference_proposer_name: "Red",
};

const PROPOSAL = {
  id: "proposal-1",
  status: 0,
  reference_name: "Mario",
  reference_family_name: "Nintendo",
  proposer: { username: "Red" },
  fusion: { ...FUSION, references: [{ name: "Mario", family: { name: "Nintendo" } }] },
};

const ROUTES = {
  "GET /account/check": () => ({}),
  "GET /analytics": () => ({ data: { community: {}, user: {} } }),
  "GET /creator": () => ({ data: ["Arita"] }),
  "GET /explore/fusion/count": () => ({ data: 1 }),
  "GET /explore/history": () => ({ data: [CARD] }),
  "GET /explore/history/count": () => ({ data: 1 }),
  "GET /explore/pokedex": () => ({ data: [{ fusion_id: "fusion-1", fusion_information: CARD }] }),
  "GET /explore/ranking": () => ({ data: [CARD] }),
  "GET /explore/reference": () => ({ data: [CARD] }),
  "GET /explore/reference/card": () => ({ data: [CARD] }),
  "GET /explore/reference/count": () => ({
    data: [{ reference_family_name: "Nintendo", count: 1 }],
  }),
  "GET /fusion/draw": () => ({ data: [FUSION] }),
  "GET /reference": () => ({ data: [{ id: "reference-1", name: "Mario" }] }),
  "GET /reference_family": () => ({ data: [{ id: "family-1", name: "Nintendo" }] }),
  "GET /reference_proposal": () => ({ data: [PROPOSAL] }),
};

function renderPage(element, path = "/", token = null) {
  if (token) localStorage.setItem("pokinderToken", token);
  mockBackend(ROUTES);

  const router = createMemoryRouter(
    [{ element: <Layout />, children: [{ path: "*", element: element }] }],
    { initialEntries: [path] },
  );

  return render(
    <AuthenticationProvider>
      <ThemeProvider>
        <QueryClientProvider client={new QueryClient()}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </ThemeProvider>
    </AuthenticationProvider>,
  );
}

beforeAll(() => initInternationalization());
beforeEach(() => {
  document.documentElement.lang = "en";
  localStorage.clear();
  mockLayout();
  resizeScreen(1920, 950);
});
afterEach(() => vi.restoreAllMocks());

describe("Test cases for the accessibility of pages", () => {
  it.each([
    { name: "Vote", page: <Vote />, text: "Pikasaur" },
    { name: "Explore pokedex", page: <Explore />, path: "/?mode=pokedex", text: "Pikasaur" },
    { name: "Explore history", page: <Explore />, path: "/?mode=history", text: "Pikasaur" },
    { name: "Explore reference", page: <Explore />, path: "/?mode=reference", text: "Pikasaur" },
    { name: "Explore ranking", page: <Explore />, path: "/?mode=ranking", text: "Pikasaur" },
    { name: "Analytics", page: <Analytics />, text: "Community statistics" },
    { name: "Log in", page: <LogIn />, text: "Password" },
    { name: "Sign up", page: <SignUp />, text: "Password" },
    { name: "Forgot password", page: <ForgotPassword />, text: "Email" },
    {
      name: "New password",
      page: <NewPassword />,
      path: "/?token=token",
      text: "Change your password",
    },
    { name: "Settings", page: <Settings />, token: ADMIN_TOKEN, text: "Password" },
    { name: "Proposals", page: <Proposals />, token: ADMIN_TOKEN, text: "Mario" },
    { name: "Admin", page: <Admin />, token: ADMIN_TOKEN, text: "Mario" },
    { name: "Not found", page: <NotFound />, text: /Trainer/ },
  ])("$name page should have no problem", async ({ page, path, token, text }) => {
    renderPage(page, path, token);
    await screen.findAllByText(text);

    expect(await findAccessibilityProblems()).toEqual([]);
  });

  it.each([
    { name: "Filters", page: <Explore />, path: "/?mode=history", button: "Add filter" },
    { name: "Accept proposal", page: <Admin />, button: "Accept" },
    { name: "Refuse proposal", page: <Admin />, button: "Refuse" },
  ])("$name modal should have no problem", async ({ page, path, button }) => {
    renderPage(page, path, ADMIN_TOKEN);

    await screen.findByRole("button", { name: button });
    // NOTE: the tables recreate their buttons at each render, so get the latest one.
    fireEvent.click(screen.getByRole("button", { name: button }));
    await screen.findByRole("dialog");

    expect(await findAccessibilityProblems()).toEqual([]);
  });
});
