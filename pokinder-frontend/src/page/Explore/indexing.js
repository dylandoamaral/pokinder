import { MODE_RANKING, MODE_REFERENCE } from "./modes";

// NOTE: the other modes show the votes of the current user.
const INDEXED_MODES = [MODE_RANKING, MODE_REFERENCE];
const MAX_INDEXED_FILTERS = 1;

/** The canonical url ignores unknown parameters and always sorts the filters in the same order. */
export function getIndexing(mode, filters, defaultFilters) {
  const activeFilters = Object.keys(defaultFilters).filter(
    (key) => filters[key] !== defaultFilters[key],
  );
  const parameters = new URLSearchParams({ mode });
  activeFilters.forEach((key) => parameters.set(key, filters[key]));

  return {
    canonical: `https://pokinder.com/explore?${parameters}`,
    noindex: !INDEXED_MODES.includes(mode) || activeFilters.length > MAX_INDEXED_FILTERS,
  };
}
