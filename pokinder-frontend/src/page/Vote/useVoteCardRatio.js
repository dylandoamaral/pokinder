import useIsMobile from "../../hook/useIsMobile";
import useMediaQuery from "../../hook/useMediaQuery";

/**
 * The size of the images of the vote card, reduced when the screen is too small for the full card.
 */
export default function useVoteCardRatio() {
  const [isMobile] = useIsMobile();
  const isShort = useMediaQuery("(max-height: 849px)");
  const isVeryShort = useMediaQuery("(max-height: 740px)");

  if (isMobile) return 0.75;
  // NOTE: Leave more room on a laptop, as it also displays the footer and the keyboard hints.
  if (isVeryShort) return 0.6;
  if (isShort) return 0.75;
  return 1;
}
