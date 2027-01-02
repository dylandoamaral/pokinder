import useIsMobile from "../../hook/useIsMobile";
import useIsShort from "../../hook/useIsShort";
import useMediaQuery from "../../hook/useMediaQuery";

/**
 * The size of the images of the vote card, reduced when the screen is too small for the full card.
 */
export default function useVoteCardRatio() {
  const [isMobile] = useIsMobile();
  const isShort = useIsShort();
  const isMedium = useMediaQuery("(max-height: 849px)");

  if (isMobile) return 0.75;
  // NOTE: Leave more room on a laptop, as it also displays the keyboard hints.
  if (isShort) return 0.6;
  if (isMedium) return 0.75;
  return 1;
}
