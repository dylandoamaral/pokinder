import { useEffect, useReducer } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "react-query";

import { formatRelativeTime } from "../../../utils/date";

import styles from "./ExploreRankingRefresh.module.css";

export const RANKING_REFRESHED_AT_KEY = "ranking_refreshed_at";

const ONE_MINUTE = 60 * 1000;

// NOTE: separated from the cards, because they are all requested again when their parent renders.
export default function ExploreRankingRefresh() {
  const { t, i18n } = useTranslation();
  const [, renderAgain] = useReducer((count) => count + 1, 0);

  // NOTE: filled when the first cards are loaded, to always match the displayed ranking.
  const { data: refreshedAt } = useQuery(RANKING_REFRESHED_AT_KEY, { enabled: false });

  useEffect(() => {
    const interval = setInterval(renderAgain, ONE_MINUTE);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className={styles.container}>
      {refreshedAt &&
        t("Ranking updated", { date: formatRelativeTime(refreshedAt, i18n.language) })}
    </div>
  );
}
