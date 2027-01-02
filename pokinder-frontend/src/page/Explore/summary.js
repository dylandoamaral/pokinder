import { MODE_HISTORY, MODE_RANKING, MODE_REFERENCE } from "./modes";

// NOTE: several filters are too long to describe, only mention a filter used alone.
function getSubject(t, filters, defaultFilters) {
  const activeFilters = Object.keys(defaultFilters).filter(
    (key) => filters[key] !== defaultFilters[key],
  );
  const key = activeFilters.length === 1 ? activeFilters[0] : undefined;
  const value = filters[key];

  switch (key) {
    case "headNameOrCategory":
      return t("Subject head", { value: t(value) });
    case "bodyNameOrCategory":
      return t("Subject body", { value: t(value) });
    case "referenceFamilyName":
    case "referenceName":
      return t("Subject reference", { value });
    case "creatorName":
      return t("Subject creator", { value });
    default:
      return t("Subject default");
  }
}

/** Title and description of the current view, used by search engines and when the page is shared. */
export function getSummary(t, mode, filters, defaultFilters) {
  const subject = getSubject(t, filters, defaultFilters);

  switch (mode) {
    case MODE_RANKING:
      return {
        title: t("Ranking title", { subject }),
        description: t("Ranking description", { subject }),
      };
    case MODE_REFERENCE:
      return {
        title: t("Reference title", { subject }),
        description: t("Reference description", { subject }),
      };
    case MODE_HISTORY:
      return { title: t("Vote history"), description: t("History description") };
    default:
      return { title: t("Pokedex"), description: t("Pokedex description") };
  }
}
