import useMediaQuery from "./useMediaQuery";

/**
 * Whether the main way to interact with the screen can't hover, like a finger.
 */
export default function useIsTouch() {
  return useMediaQuery("(hover: none)");
}
