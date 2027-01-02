import useMediaQuery from "./useMediaQuery";

export default function useIsMobile() {
  const isMobile = useMediaQuery("(max-width: 560px)");

  return [isMobile];
}
