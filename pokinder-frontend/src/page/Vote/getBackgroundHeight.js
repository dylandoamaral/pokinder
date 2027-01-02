// The height of the texts and the spaces of the card, which keep the same size on every screen.
const FIXED_HEIGHT = 185;

/**
 * The height of the card behind the images, where only the part holding the images is reduced.
 */
export default function getBackgroundHeight(fullHeight, ratio, isMobile) {
  if (isMobile) return fullHeight * ratio;
  return FIXED_HEIGHT + (fullHeight - FIXED_HEIGHT) * ratio;
}
