import useMediaQuery from "./useMediaQuery";

/**
 * Whether the screen is too short to display everything, whatever its width.
 */
export default function useIsShort() {
  return useMediaQuery("(max-height: 740px)");
}
