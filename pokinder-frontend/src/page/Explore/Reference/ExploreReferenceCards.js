import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "react-query";
import AutoSizer from "react-virtualized-auto-sizer";
import { VariableSizeList } from "react-window";
import InfiniteLoader from "react-window-infinite-loader";
import { v4 as uuidv4 } from "uuid";

import { useAfterEffect } from "../../../hook/useAfterEffect";
import useIsMobile from "../../../hook/useIsMobile";

import {
  MAXIMUM_LIMIT,
  getExploreReference,
  getExploreReferenceCount,
} from "../../../api/pokinder";

import { getName } from "../../../utils/pokemon";

import Heading from "../../../component/atom/Heading/Heading";
import Loader from "../../../component/atom/Loader/Loader";

import {
  CARD_GAP,
  CARD_GAP_MOBILE,
  CARD_HEIGHT,
  CARD_WIDTH,
  calculateCardsPerRow,
} from "../ExploreCard";
import ExploreCardLoading from "../ExploreCardLoading";
import ExploreReferenceCard from "./ExploreReferenceCard";
import styles from "./ExploreReferenceCards.module.css";
import { buildRows } from "./rows";

const TITLE_HEIGHT = 80;
const LOADED_CARDS = 45;

function List({ width, height, items, state, counts, filters }) {
  const [isMobile] = useIsMobile();

  const infiniteLoaderRef = useRef(null);
  const queries = useRef({});

  // NOTE: a screen narrower than a card still displays one card per row.
  const cardsPerRow = Math.max(1, calculateCardsPerRow(width, 0, isMobile));
  const rows = useMemo(() => buildRows(counts, cardsPerRow), [counts, cardsPerRow]);

  const requestsPerSecond = 4;

  const refreshId = state.id + cardsPerRow;
  const cardGap = isMobile ? CARD_GAP_MOBILE : CARD_GAP;

  useEffect(() => {
    if (!infiniteLoaderRef.current) return;

    infiniteLoaderRef.current.resetloadMoreItemsCache();
  }, [refreshId]);

  async function loadItems(filters, limit, offset) {
    return await getExploreReference(filters, limit, offset);
  }

  function renderAllCard(index, data) {
    if (data === "UNAVAILABLE") return null;
    if (data === undefined) return <ExploreCardLoading key={index} />;
    if (data === "WAITING") return <ExploreCardLoading key={index} />;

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

    const fusionReferenceName = data.reference_name;
    const fusionReferenceLink = data.reference_link;
    const fusionReferenceProposer = data.reference_proposer_name;

    return (
      <ExploreReferenceCard
        key={index}
        fusionId={fusionId}
        fusionPath={fusionPath}
        fusionIsRemoved={fusionIsRemoved}
        fusionName={fusionName}
        fusionHeadName={data.fusion_head_name}
        fusionBodyName={data.fusion_body_name}
        fusionReferences={fusionReferences}
        fusionReferenceName={fusionReferenceName}
        fusionReferenceLink={fusionReferenceLink}
        fusionReferenceProposer={fusionReferenceProposer}
      />
    );
  }

  function renderRow(rowIndex, style) {
    const { title, startIndex, amount } = rows[rowIndex];

    if (title !== undefined) {
      return (
        <div className={styles.title} style={style}>
          <Heading align="left" level={2}>
            {title}
          </Heading>
        </div>
      );
    }

    const cardIndexes = Array.from({ length: amount }, (_, i) => i + startIndex);
    // NOTE: used for the last row to align cards.
    const phantomIndexes = Array.from(
      { length: cardsPerRow - amount },
      (_, i) => i + startIndex + amount,
    );

    return (
      <div className={styles.cards} style={{ ...style, "--card-gap": `${cardGap}px` }}>
        {cardIndexes.map((index) => renderAllCard(index, items[index]))}
        {phantomIndexes.map((index) => (
          <div key={index} style={{ width: `${CARD_WIDTH}px` }} />
        ))}
      </div>
    );
  }

  function getItemSize(rowIndex) {
    // NOTE: the gap is already below the cards of the previous family.
    return rows[rowIndex].title === undefined ? CARD_HEIGHT + cardGap : TITLE_HEIGHT - cardGap;
  }

  // NOTE: The goal is to delay query when we reach more than {requestsPerSecond} per secondes.
  function calculateQueryStartDate(now) {
    const allQueries = Object.values(queries.current);

    if (allQueries.length < requestsPerSecond) return now;

    const oneSecondAgo = now - 1000;
    const recentQueries = allQueries.filter((data) => data["startDate"] >= oneSecondAgo);

    if (recentQueries.length < requestsPerSecond) return now;

    const sortedQueries = recentQueries.sort(
      (a, b) => new Date(a["startDate"]) - new Date(b["startDate"]),
    );
    const farAwayQuery = sortedQueries[sortedQueries.length - requestsPerSecond];

    return farAwayQuery["startDate"] + 1000;
  }

  async function loadMoreItems(startRowIndex, stopRowIndex) {
    const stopRow = rows[stopRowIndex];
    const firstCard = rows[startRowIndex].startIndex;
    const lastCard = stopRow.startIndex + stopRow.amount;
    const requests = [];

    for (let offset = firstCard; offset < lastCard; offset += MAXIMUM_LIMIT) {
      requests.push(loadCards(offset, Math.min(MAXIMUM_LIMIT, lastCard - offset)));
    }

    await Promise.all(requests);
  }

  async function loadCards(offset, limit) {
    const now = Date.now();
    const queryId = uuidv4();
    const queryData = { startDate: calculateQueryStartDate(now), status: "IN_PROGRESS" };

    queries.current[queryId] = queryData;

    for (let index = 0; index < limit; index++) {
      items[index + offset] = "WAITING";
    }

    await new Promise((resolve) => setTimeout(resolve, queryData["startDate"] - now));

    try {
      const data = await loadItems(filters, limit, offset);

      for (let index = 0; index < limit; index++) {
        if (data[index]) items[index + offset] = data[index];
        else items[index + offset] = "UNAVAILABLE";
      }

      queries.current[queryId]["status"] = { status: "DONE" };
    } catch (error) {
      console.error("Error while loading cards:", error);

      for (let index = 0; index < limit; index++) {
        delete items[index + offset];
      }

      // NOTE: the loader ignores a range already requested, forget it to try again on the next scroll.
      infiniteLoaderRef.current?.resetloadMoreItemsCache();
    }
  }

  // NOTE: a title follows the state of its first card, otherwise each family would have its own request.
  function isItemLoaded(rowIndex) {
    return !!items[rows[rowIndex].startIndex];
  }

  return (
    <InfiniteLoader
      key={refreshId}
      ref={infiniteLoaderRef}
      isItemLoaded={isItemLoaded}
      itemCount={rows.length}
      loadMoreItems={loadMoreItems}
      minimumBatchSize={Math.ceil(LOADED_CARDS / cardsPerRow)}
      threshold={Math.ceil(LOADED_CARDS / cardsPerRow)}
    >
      {({ onItemsRendered, ref }) => (
        <VariableSizeList
          height={height}
          className={styles.loader}
          itemCount={rows.length}
          estimatedItemSize={CARD_HEIGHT + cardGap}
          itemSize={getItemSize}
          onItemsRendered={onItemsRendered}
          ref={ref}
          width={width}
        >
          {({ index, style }) => renderRow(index, style)}
        </VariableSizeList>
      )}
    </InfiniteLoader>
  );
}

export default function ExploreReferenceCards({ filters }) {
  async function loadItemsCount() {
    return await getExploreReferenceCount(filters);
  }

  const [state, setState] = useState({ id: uuidv4() });
  const items = useMemo(() => ({}), [state.id]);
  const { data: counts, isRefetching } = useQuery(
    ["card", state.id],
    async () => loadItemsCount(filters),
    { staleTime: Infinity, cacheTime: 0 },
  );

  useAfterEffect(() => {
    setState({ id: uuidv4() });
  }, [filters, isRefetching]);

  if (counts === undefined) {
    return (
      <div className={styles.loading}>
        <Loader loading={true} />
      </div>
    );
  }

  return (
    <div style={{ flex: "1 1 auto" }}>
      <AutoSizer>
        {({ height, width }) => (
          <List
            width={width}
            height={height}
            items={items}
            state={state}
            counts={counts}
            filters={filters}
          />
        )}
      </AutoSizer>
    </div>
  );
}
