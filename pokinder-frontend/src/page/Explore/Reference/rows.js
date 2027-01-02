/**
 * Flatten the families into title rows and card rows, so that the list only mounts the visible cards.
 *
 * @param {array} counts - The name and the amount of cards of each family, in the order of the cards.
 * @param {number} cardsPerRow - The maximum amount of cards in a row.
 * @returns {array} The rows, `startIndex` being the index of the next card among all the families.
 */
export function buildRows(counts, cardsPerRow) {
  const rows = [];
  let startIndex = 0;

  for (const { reference_family_name: title, count } of counts) {
    const endIndex = startIndex + count;

    rows.push({ title, startIndex, amount: 0 });

    while (startIndex < endIndex) {
      const amount = Math.min(cardsPerRow, endIndex - startIndex);
      rows.push({ startIndex, amount });
      startIndex += amount;
    }
  }

  return rows;
}
