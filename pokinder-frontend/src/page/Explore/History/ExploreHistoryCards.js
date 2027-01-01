import { getExploreHistory, getExploreHistoryCount } from "../../../api/pokinder";

import { getName } from "../../../utils/pokemon";

import ExploreCardsGrid from "../ExploreCardsGrid";
import ExploreHistoryCard from "./ExploreHistoryCard";

export default function ExploreHistoryCards({ filters }) {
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

    const fusionVoteType = data.vote_type;
    const fusionVoteAt = data.vote_created_at;

    return (
      <ExploreHistoryCard
        key={fusionId}
        fusionId={fusionId}
        fusionPath={fusionPath}
        fusionIsRemoved={fusionIsRemoved}
        fusionName={fusionName}
        fusionHeadName={data.fusion_head_name}
        fusionBodyName={data.fusion_body_name}
        fusionReferences={fusionReferences}
        fusionVoteType={fusionVoteType}
        fusionVoteAt={fusionVoteAt}
        rowIndex={rowIndex}
      />
    );
  }

  async function loadItems(filters, limit, offset) {
    return await getExploreHistory(filters, limit, offset);
  }

  async function loadItemsCount(filters) {
    return await getExploreHistoryCount(filters);
  }

  return (
    <ExploreCardsGrid
      filters={filters}
      loadItems={loadItems}
      loadItemsCount={loadItemsCount}
      renderCard={renderCard}
    />
  );
}
