import axe from "axe-core";

// NOTE: jsdom has no layout, so the contrasts can only be checked in a real browser.
const OPTIONS = { rules: { "color-contrast": { enabled: false } } };

/** Audit the whole document and return the problems in a readable form. */
export async function findAccessibilityProblems() {
  const { violations } = await axe.run(document, OPTIONS);

  return violations.flatMap(({ id, nodes }) => nodes.map(({ html }) => `${id}: ${html}`));
}
