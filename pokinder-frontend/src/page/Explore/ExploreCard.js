import { memo } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";

import useIsMobile from "../../hook/useIsMobile";

import { fusionUrl } from "../../utils/fusion";

import Sprite from "../../component/atom/Sprite/Sprite";

import styles from "./ExploreCard.module.css";

export const CARD_PADDING_WIDTH = 6;
export const CARD_PADDING_HEIGHT = 6;
export const CARD_BORDER_WIDTH = 6;
export const CARD_WIDTH = 160 + CARD_PADDING_WIDTH * 2 + CARD_BORDER_WIDTH * 2;
export const CARD_HEIGHT = 250 + CARD_PADDING_HEIGHT * 2 + CARD_BORDER_WIDTH * 2;
export const CARD_GAP = 16;
export const CARD_GAP_MOBILE = 4;

export function calculateCardsPerRow(width, cardPlaced = 0, isMobile) {
  const cardGap = isMobile ? CARD_GAP_MOBILE : CARD_GAP;

  if (cardPlaced === 0) {
    if (width < CARD_WIDTH) return 0;
    else return calculateCardsPerRow(width - CARD_WIDTH, 1, isMobile);
  } else {
    if (width < CARD_WIDTH + cardGap) return cardPlaced;
    else return calculateCardsPerRow(width - CARD_WIDTH - cardGap, cardPlaced + 1, isMobile);
  }
}

export const ExploreCard = memo(function ExploreCard({
  fusionId,
  fusionPath,
  fusionIsRemoved,
  fusionName,
  fusionHeadName,
  fusionBodyName,
  rowIndex,
  children,
}) {
  const { t } = useTranslation();
  const [isMobile] = useIsMobile();
  const location = useLocation();

  const formattedFusionPath = fusionIsRemoved
    ? `${fusionPath.slice(0, -1)} (${t("Old")})`
    : fusionPath;
  const useMini = fusionName.length >= 18;

  return (
    <div className={styles["card-wrapper"]}>
      <div
        className={styles.container}
        style={{
          "--card-padding-width": CARD_PADDING_WIDTH + "px",
          "--card-padding-height": CARD_PADDING_HEIGHT + "px",
          "--card-border-width": CARD_BORDER_WIDTH + "px",
          "--card-width": CARD_WIDTH + "px",
          "--card-height": CARD_HEIGHT + "px",
          "--card-clickable": 1,
          boxShadow: isMobile ? "none" : "0px 4px 5px 2px #00000033",
        }}
      >
        <div className={styles.front}>
          <Link
            className={styles.cardLink}
            to={fusionUrl(fusionPath, fusionId, fusionHeadName, fusionBodyName)}
            state={{ from: location.pathname + location.search }}
            aria-label={t("View fusion", { name: fusionName })}
          />
          <div className={styles.illustration}>
            <Sprite
              filename={fusionId}
              href={null}
              size={144}
              type="fusion"
              alt={`Fusion sprite ${fusionPath}`}
              fetchPriority={rowIndex === 0 ? "high" : "auto"}
            />
          </div>
          <div className={styles.title}>
            <div className={useMini ? styles.nameMini : styles.name}>{fusionName}</div>
            <div className={useMini ? styles.pathMini : styles.path}>{formattedFusionPath}</div>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
});

export default ExploreCard;
