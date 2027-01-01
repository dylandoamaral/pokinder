import { useMutation } from "react-query";

import { addVote } from "../api/pokinder";

const MAX_RETRIES = 3;

// NOTE: Voting again for the same fusion replaces the vote, so sending it several times is safe.
function shouldRetry(failureCount, error) {
  const isTemporary = error.response === undefined || error.response.status === 429;

  return isTemporary && failureCount < MAX_RETRIES;
}

/**
 * Mutation to vote for a fusion, retried when the server is unreachable or rate limits the user.
 */
export function useAddVote() {
  return useMutation(({ fusionId, voteType }) => addVote(fusionId, voteType), {
    retry: shouldRetry,
  });
}
