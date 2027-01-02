import { Suspense, lazy, useMemo } from "react";
import { useTranslation } from "react-i18next";

import useQueryParameters from "../../hook/useQueryParameters";

import Heading from "../../component/atom/Heading/Heading";
import Page from "../../component/organism/Page/Page";

import styles from "./Explore.module.css";
import ExploreMenu from "./ExploreMenu";
import { getIndexing } from "./indexing";
import { MODE_HISTORY, MODE_POKEDEX, MODE_RANKING, MODE_REFERENCE } from "./modes";
import { getSummary } from "./summary";

const ExploreHistoryCards = lazy(() => import("./History/ExploreHistoryCards"));
const ExplorePokedexCards = lazy(() => import("./Pokedex/ExplorePokedexCards"));
const ExploreRankingCards = lazy(() => import("./Ranking/ExploreRankingCards"));
const ExploreReferenceCards = lazy(() => import("./Reference/ExploreReferenceCards"));

export default function Explore() {
  const { t } = useTranslation();

  const [parameters, setParameters] = useQueryParameters();
  const currentMode = parameters.mode || MODE_RANKING;

  function setCurrentMode(mode) {
    setParameters({ ...parameters, mode: mode });
  }

  function getDefaultFilters() {
    const sharedDefaultFilters = {
      headNameOrCategory: "All",
      bodyNameOrCategory: "All",
      referenceFamilyName: "All",
      referenceName: "All",
      creatorName: "All",
    };

    switch (currentMode) {
      case MODE_HISTORY:
        const specificDefaultFilters = {
          downvoteEnabled: true,
          favoriteEnabled: true,
          upvoteEnabled: true,
        };

        return { ...sharedDefaultFilters, ...specificDefaultFilters };
      default:
        return sharedDefaultFilters;
    }
  }

  function getFilters(defaultFilters) {
    let filters = {};

    for (const key in defaultFilters) {
      if (parameters[key] !== undefined && parameters[key] !== defaultFilters[key]) {
        filters[key] = parameters[key];
      } else {
        filters[key] = defaultFilters[key];
      }
    }

    return filters;
  }

  // NOTE: the cards are loaded again when the filters change, keep the same object between renders.
  const defaultFilters = useMemo(getDefaultFilters, [currentMode]);
  const filters = useMemo(() => getFilters(defaultFilters), [parameters, defaultFilters]);
  const { canonical, noindex } = getIndexing(currentMode, filters, defaultFilters);

  function renderCards() {
    switch (currentMode) {
      case MODE_POKEDEX:
        return <ExplorePokedexCards filters={filters} />;
      case MODE_HISTORY:
        return <ExploreHistoryCards filters={filters} />;
      case MODE_REFERENCE:
        return <ExploreReferenceCards filters={filters} />;
      case MODE_RANKING:
        return <ExploreRankingCards filters={filters} />;
      default:
        return <ExplorePokedexCards filters={filters} />;
    }
  }

  const { title, description } = getSummary(t, currentMode, filters, defaultFilters);

  return (
    <Page
      name={title}
      description={description}
      canonical={canonical}
      noindex={noindex}
      overflow={"scroll"}
    >
      <Heading visuallyHidden>{t("Explore")}</Heading>
      <div className={styles.container}>
        <ExploreMenu
          currentMode={currentMode}
          setCurrentMode={setCurrentMode}
          defaultFilters={defaultFilters}
          filters={filters}
          parameters={parameters}
          setParameters={setParameters}
        />
        <Suspense>{renderCards()}</Suspense>
      </div>
    </Page>
  );
}
