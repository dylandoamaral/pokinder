import { useQueryClient } from "react-query";

import { getExploreFusionCount, getExploreRanking } from "../../../api/pokinder";

import { getName, getScore } from "../../../utils/pokemon";

import ExploreCardsGrid from "../ExploreCardsGrid";
import ExploreRankingCard from "./ExploreRankingCard";
import ExploreRankingRefresh, { RANKING_REFRESHED_AT_KEY } from "./ExploreRankingRefresh";

export default function ExploreRankingCards({ filters }) {
  const queryClient = useQueryClient();

  function renderCard(data, rowIndex) {
    const fusionId = data.fusion_id;
    const fusionPath = data.fusion_path;
    const fusionIsRemoved = data.fusion_is_removed;
    const fusionName = getName(
      data.fusion_head_name,
      data.fusion_head_name_separator_index,
      data.fusion_body_name,
      data.fusion_body_name_separator_index,
    );
    const fusionReferences = data.fusion_references;

    const fusionRank = data.fusion_rank;
    const fusionScore = getScore(data.fusion_score);
    const fusionVoteCount = data.fusion_vote_count;

    return (
      <ExploreRankingCard
        key={fusionId}
        fusionId={fusionId}
        fusionPath={fusionPath}
        fusionIsRemoved={fusionIsRemoved}
        fusionName={fusionName}
        fusionHeadName={data.fusion_head_name}
        fusionBodyName={data.fusion_body_name}
        fusionReferences={fusionReferences}
        fusionRank={fusionRank}
        fusionScore={fusionScore}
        fusionVoteCount={fusionVoteCount}
        rowIndex={rowIndex}
      />
    );
  }

  async function loadItems(filters, limit, offset) {
    const fusions = await getExploreRanking(filters, limit, offset);

    if (offset === 0) {
      queryClient.setQueryData(RANKING_REFRESHED_AT_KEY, fusions[0]?.ranking_refreshed_at ?? null);
    }

    return fusions;
  }

  async function loadItemsCount(filters) {
    return await getExploreFusionCount(filters);
  }

  return (
    <>
      <ExploreRankingRefresh />
      <ExploreCardsGrid
        filters={filters}
        loadItems={loadItems}
        loadItemsCount={loadItemsCount}
        renderCard={renderCard}
      />
    </>
  );
}
