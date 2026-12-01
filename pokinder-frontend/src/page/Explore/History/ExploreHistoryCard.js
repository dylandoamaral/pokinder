import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation } from "react-query";

import { useAfterEffect } from "../../../hook/useAfterEffect";

import { addVote } from "../../../api/pokinder";

import { formatRelativeTime } from "../../../utils/date";

import ExploreCard from "../ExploreCard";
import styles from "./ExploreHistoryCard.module.css";
import ExploreHistoryCardButton from "./ExploreHistoryCardButton";

export default function ExploreHistoryCard({
  fusionId,
  fusionPath,
  fusionIsRemoved,
  fusionName,
  fusionHeadName,
  fusionBodyName,
  fusionReferences,
  fusionVoteType,
  fusionVoteAt,
  rowIndex,
}) {
  const { t, i18n } = useTranslation();

  const [currentVoteType, setCurrentVoteType] = useState(fusionVoteType);

  const { mutate } = useMutation(async () => {
    addVote(fusionId, currentVoteType);
  });

  useAfterEffect(() => {
    mutate();
  }, [currentVoteType, mutate]);

  function storeVote(e, newVoteType) {
    e.stopPropagation();
    if (currentVoteType === newVoteType) return;
    setCurrentVoteType(newVoteType);
  }

  return (
    <ExploreCard
      fusionId={fusionId}
      fusionPath={fusionPath}
      fusionIsRemoved={fusionIsRemoved}
      fusionName={fusionName}
      fusionHeadName={fusionHeadName}
      fusionBodyName={fusionBodyName}
      fusionReferences={fusionReferences}
      rowIndex={rowIndex}
    >
      <div className={styles.details}>
        <ExploreHistoryCardButton
          variant="downvote"
          filled={currentVoteType === 1}
          onClick={(e) => storeVote(e, 1)}
        />
        <ExploreHistoryCardButton
          variant="favorite"
          filled={currentVoteType === 2}
          onClick={(e) => storeVote(e, 2)}
        />
        <ExploreHistoryCardButton
          variant="upvote"
          filled={currentVoteType === 0}
          onClick={(e) => storeVote(e, 0)}
        />
      </div>
      <div className={styles.credit}>
        {t("Voted")} {formatRelativeTime(fusionVoteAt, i18n.language)}
      </div>
    </ExploreCard>
  );
}
