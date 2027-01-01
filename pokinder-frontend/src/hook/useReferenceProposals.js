import { useMemo } from "react";
import { useInfiniteQuery } from "react-query";

import { listReferenceProposals } from "../api/pokinder";

/**
 * Load the reference proposals page by page, the next page is loaded by `onScrollFinish`.
 */
export default function useReferenceProposals({ limit, proposerId, statuses, isDesc = false }) {
  const { data, refetch, fetchNextPage, isFetching, hasNextPage } = useInfiniteQuery({
    queryKey: ["reference_proposals", proposerId, statuses, isDesc],
    queryFn: ({ pageParam = 0 }) =>
      listReferenceProposals(limit, pageParam, proposerId, statuses, isDesc),
    getNextPageParam: (lastPage) => {
      // NOTE: must be undefined, any other value would fetch a page again when refetching.
      if (lastPage.records.length < limit) return undefined;
      return lastPage.previousOffset + limit;
    },
    staleTime: 10 * 60 * 1000,
    cacheTime: 0,
  });

  const proposals = useMemo(() => data?.pages.flatMap((page) => page.records) ?? [], [data]);

  function onScrollFinish() {
    if (isFetching || !hasNextPage) return;

    fetchNextPage();
  }

  return { proposals, refetch, isFetching, onScrollFinish };
}
