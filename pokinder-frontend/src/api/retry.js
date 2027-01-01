const MAX_RETRIES = 3;

// NOTE: The API counts the requests per second. The browser can't read the exact delay from its headers.
export const RATE_LIMIT_DELAY = 1000;

function isRateLimited(error) {
  return error.response?.status === 429;
}

/**
 * Check if the HTTP client should send a rate limited request again. Only reads are safe to repeat.
 */
export function shouldRetryRequest(error) {
  const { method, rateLimitRetries = 0 } = error.config || {};

  return isRateLimited(error) && method === "get" && rateLimitRetries < MAX_RETRIES;
}

/**
 * Retry policy of react-query, without the requests already sent again by the HTTP client.
 */
export function shouldRetryQuery(failureCount, error) {
  return !isRateLimited(error) && failureCount < MAX_RETRIES;
}
