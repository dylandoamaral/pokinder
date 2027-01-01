import { render, screen } from "@testing-library/react";
import i18n from "i18next";
import { QueryClient, QueryClientProvider } from "react-query";

import ExploreRankingCard from "../../../../src/page/Explore/Ranking/ExploreRankingCard";

import { AuthenticationProvider } from "../../../../src/context/authentication";
import { initInternationalization } from "../../../../src/context/internationalization";

function renderCard({ rank = 1, voteCount = 10 }) {
  render(
    <AuthenticationProvider>
      <QueryClientProvider client={new QueryClient()}>
        <ExploreRankingCard
          fusionId="fusion-1"
          fusionPath="25.1"
          fusionIsRemoved={false}
          fusionName="Pikasaur"
          fusionReferences={[]}
          fusionRank={rank}
          fusionScore={90}
          fusionVoteCount={voteCount}
          rowIndex={0}
        />
      </QueryClientProvider>
    </AuthenticationProvider>,
  );
}

beforeAll(() => initInternationalization());
afterEach(() => i18n.changeLanguage("en"));

describe("Test cases for ExploreRankingCard", () => {
  it.each([
    { language: "en", rank: 1, expected: "1st" },
    { language: "en", rank: 2, expected: "2nd" },
    { language: "en", rank: 3, expected: "3rd" },
    { language: "en", rank: 11, expected: "11th" },
    { language: "en", rank: 21, expected: "21st" },
    { language: "en", rank: 112, expected: "112th" },
    { language: "en", rank: 1001, expected: "1001" },
    { language: "fr", rank: 1, expected: "1er" },
    { language: "fr", rank: 2, expected: "2e" },
    { language: "fr", rank: 21, expected: "21e" },
    { language: "fr", rank: 1001, expected: "1001" },
  ])("Rank $rank should be $expected in $language", async ({ language, rank, expected }) => {
    await i18n.changeLanguage(language);
    renderCard({ rank });

    expect(screen.getByText(expected)).toBeTruthy();
  });

  it.each([
    { language: "en", voteCount: 1, expected: "1 vote" },
    { language: "en", voteCount: 1234, expected: "1,234 votes" },
    { language: "fr", voteCount: 1234, expected: "1 234 votes" },
  ])(
    "$voteCount votes should be displayed as $expected in $language",
    async ({ language, voteCount, expected }) => {
      await i18n.changeLanguage(language);
      renderCard({ voteCount });

      expect(screen.getByText(expected)).toBeTruthy();
    },
  );
});
