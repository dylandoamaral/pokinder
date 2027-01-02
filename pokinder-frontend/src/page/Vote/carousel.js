// The number of fusions rendered, the focused one included.
export const CACHED_FUSIONS = 6;
// The position of the fusion to vote for, after the ones already voted.
export const FOCUSED_INDEX = CACHED_FUSIONS - 1;
// NOTE: The carousel is centered, so it always has the same length. Missing fusions are empty objects.
const CAROUSEL_LENGTH = FOCUSED_INDEX + CACHED_FUSIONS;

export function isFusion(value) {
  return Boolean(value?.path);
}

/**
 * Check that a saved carousel can be rendered and has a fusion to vote for.
 */
export function isCarouselValid(carousel, queue) {
  return (
    Array.isArray(carousel) &&
    carousel.length === CAROUSEL_LENGTH &&
    carousel.every((fusion) => fusion !== null) &&
    isFusion(carousel[FOCUSED_INDEX]) &&
    Array.isArray(queue) &&
    queue.every(isFusion)
  );
}

/**
 * Move fusions from the queue to the empty places of the carousel.
 */
export function fillCarousel(carousel, queue) {
  const voted = Array.from({ length: FOCUSED_INDEX }, (_, key) => carousel[key] || {});
  const upcoming = [...carousel.slice(FOCUSED_INDEX).filter(isFusion), ...queue];

  return {
    carousel: [
      ...voted,
      ...Array.from({ length: CACHED_FUSIONS }, (_, key) => upcoming[key] || {}),
    ],
    queue: upcoming.slice(CACHED_FUSIONS),
  };
}

/**
 * Remove the drawn fusions that are already known. The API can return a fusion again until its vote is stored.
 */
export function removeKnownFusions(drawnFusions, knownFusions) {
  const knownIds = new Set(knownFusions.map(({ id }) => id));

  return drawnFusions.filter(({ id }) => !knownIds.has(id));
}
