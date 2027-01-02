import { levenshtein, normalize } from "./string";

// NOTE: a select becomes too slow to type in with the thousands of references.
export const MAXIMUM_REFERENCES = 50;
export const MAXIMUM_CLOSE_REFERENCES = 5;

export function formatReference(name, familyName) {
  return `${name} (${familyName})`;
}

/**
 * Search the references having all the words of the input in their name or their family.
 *
 * @returns {object} The best references, and whether some others are left out.
 */
export function searchReferences(input, references) {
  const search = normalize(input);
  const words = search.split(/\s+/);

  function isMatching({ name, family }) {
    const text = normalize(`${name} ${family.name}`);
    return words.every((word) => text.includes(word));
  }

  // NOTE: the limit would hide the most relevant references without order.
  function getRank({ name, family }) {
    if (normalize(name).startsWith(search)) return 0;
    if (normalize(family.name).includes(search)) return 1;
    return 2;
  }

  const matches = references
    .filter(isMatching)
    .map((reference) => ({ reference, rank: getRank(reference) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ reference }) => reference);

  return {
    references: matches.slice(0, MAXIMUM_REFERENCES),
    hasMore: matches.length > MAXIMUM_REFERENCES,
  };
}

function sortLetters(text) {
  return [...text].sort().join("");
}

/**
 * Find the references whose name is the input with a few typos, the closest first.
 */
export function findCloseReferences(input, references) {
  const search = normalize(input);
  if (search.length < 3) return [];

  // NOTE: a short name has less room for typos, and two swapped letters count as two typos.
  const maximumDistance = search.length < 5 ? 1 : 2;

  return references
    .map((reference) => {
      const name = normalize(reference.name);
      return {
        reference,
        distance: levenshtein(search, name),
        // NOTE: swapped letters are the most likely typo.
        isSwapped: sortLetters(search) === sortLetters(name),
      };
    })
    .filter(({ distance }) => distance <= maximumDistance)
    .sort((a, b) => b.isSwapped - a.isSwapped || a.distance - b.distance)
    .slice(0, MAXIMUM_CLOSE_REFERENCES)
    .map(({ reference }) => reference);
}
