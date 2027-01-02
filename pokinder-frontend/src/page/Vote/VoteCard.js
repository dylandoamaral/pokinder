import * as motion from "motion/react-m";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FaPlus } from "react-icons/fa";

import { useAuthentication } from "../../hook/useAuthentication";
import useIsMobile from "../../hook/useIsMobile";

import { getFusionDescription, getName, getTypes } from "../../utils/pokemon";
import { getDaenaLink } from "../../utils/website";

import Sprite from "../../component/atom/Sprite/Sprite";
import Tooltip from "../../component/atom/Tooltip/Tooltip";
import Type from "../../component/atom/Type/Type";

import styles from "./VoteCard.module.css";
import VoteCardReference from "./VoteCardReference";
import getBackgroundHeight from "./getBackgroundHeight";
import useVoteCardRatio from "./useVoteCardRatio";

function VoteCard({ fusion, transition, onReferenceButtonClick, hasFocus = false }) {
  const { t } = useTranslation();
  const { isUser } = useAuthentication();

  const [isMobile] = useIsMobile();
  const ratio = useVoteCardRatio();

  const defaultOpacity = hasFocus ? 1 : 0.3;
  // NOTE: The compact moving part is images taking 432px.
  const defaultHeight = 617 - 432 + 432 * ratio;

  const defaultBackgroundWidthDesktop = hasFocus ? 380 : 290;
  const defaultBackgroundWidthMobile = defaultBackgroundWidthDesktop - 40;
  const defaultBackgroundWidth = isMobile
    ? defaultBackgroundWidthMobile
    : defaultBackgroundWidthDesktop;

  const defaultBackgroundHeight = getBackgroundHeight(hasFocus ? 490 : 370, ratio, isMobile);
  const defaultFusionSize = (hasFocus ? 288 : 216) * ratio;
  const defaultPokemonSize = (hasFocus ? 144 : 72) * ratio;

  // NOTE: Follow the top of the background, which is 127px below the top of the full card.
  const defaultReferenceTopPosition = isMobile ? 150 : 127 * ratio + 17;
  const defaultReferenceLeftPosition = isMobile
    ? defaultBackgroundWidthMobile - 24
    : defaultBackgroundWidthDesktop - 16;

  const fetchPriority = hasFocus ? "high" : "auto";

  const [opacity, setOpacity] = useState(defaultOpacity);
  const [backgroundWidth, setBackgroundWidth] = useState(defaultBackgroundWidth);
  const [width, setWidth] = useState(defaultBackgroundWidthDesktop);
  const [backgroundHeight, setBackgroundHeight] = useState(defaultBackgroundHeight);
  const [height, setHeight] = useState(defaultHeight);
  const [fusionSize, setFusionSize] = useState(defaultFusionSize);
  const [pokemonSize, setPokemonSize] = useState(defaultPokemonSize);
  const [referenceTopPosition, setReferenceTopPosition] = useState(defaultReferenceTopPosition);
  const [referenceLeftPosition, setReferenceLeftPosition] = useState(defaultReferenceLeftPosition);

  useEffect(() => {
    setOpacity(defaultOpacity);
    setHeight(defaultHeight);
    setBackgroundWidth(defaultBackgroundWidth);
    setWidth(defaultBackgroundWidthDesktop);
    setBackgroundHeight(defaultBackgroundHeight);
    setFusionSize(defaultFusionSize);
    setPokemonSize(defaultPokemonSize);
    setReferenceTopPosition(defaultReferenceTopPosition);
    setReferenceLeftPosition(defaultReferenceLeftPosition);
  }, [
    hasFocus,
    defaultOpacity,
    defaultHeight,
    defaultBackgroundWidth,
    defaultBackgroundWidthDesktop,
    defaultBackgroundHeight,
    defaultFusionSize,
    defaultPokemonSize,
    defaultReferenceTopPosition,
    defaultReferenceLeftPosition,
  ]);

  const cardWidth = hasFocus ? 380 : 290;

  if (Object.keys(fusion).length === 0) {
    return <div style={{ width: cardWidth }} />;
  }

  function renderReference(reference, key) {
    if (isMobile) return <></>;

    return <VoteCardReference key={key} reference={reference} />;
  }

  function renderReferenceButton() {
    if (!isUser) {
      return (
        <Tooltip text={t("Connect to propose a reference")}>
          <button
            className={`${styles.referenceButton} ${styles.referenceButtonLocked}`}
            aria-label={t("Propose reference")}
            disabled
          >
            <FaPlus className={styles.referenceButtonIcon} />
          </button>
        </Tooltip>
      );
    } else {
      return (
        <button
          className={`${styles.referenceButton} ${styles.referenceButtonUnlocked}`}
          onClick={() => onReferenceButtonClick()}
          aria-label={t("Propose reference")}
        >
          <FaPlus className={styles.referenceButtonIcon} />
        </button>
      );
    }
  }

  function renderCreators(creators) {
    if (!Array.isArray(creators) || creators.length === 0) {
      return <div className={styles.credit}></div>;
    }

    return (
      <div className={styles.credit}>
        {t("Art by", { creator: creators.map((creator) => creator.name).join(" & ") })}
      </div>
    );
  }

  function renderReferences(references) {
    if (!hasFocus) return <></>;

    return (
      <motion.div
        className={styles.references}
        style={{ left: referenceLeftPosition, top: referenceTopPosition, opacity: opacity }}
        animate={{
          left: referenceLeftPosition,
          top: referenceTopPosition,
          opacity: opacity,
        }}
        transition={transition}
      >
        {references.map((reference, key) => renderReference(reference, key))}
        {renderReferenceButton()}
      </motion.div>
    );
  }

  function renderTitle(fusion) {
    const LITTLE_LENGTH = 22;
    const MEDIUM_LENGTH = 15;

    const name = getName(
      fusion.head_name,
      fusion.head_name_separator_index,
      fusion.body_name,
      fusion.body_name_separator_index,
    );

    const path = fusion.is_removed ? `${fusion.path.slice(0, -1)} (${t("Old")})` : fusion.path;

    return (
      <div className={styles.title}>
        <span
          className={
            name.length + path.length > LITTLE_LENGTH
              ? styles.littlename
              : name.length + path.length > MEDIUM_LENGTH
                ? styles.mediumname
                : styles.name
          }
        >
          {name}
        </span>
        <span
          className={
            name.length + path.length > LITTLE_LENGTH
              ? styles.littlepath
              : name.length + path.length > MEDIUM_LENGTH
                ? styles.mediumpath
                : styles.path
          }
        >
          #{t(path)}
        </span>
      </div>
    );
  }

  function getDaenaSpriteLink(fusion) {
    if (!hasFocus) return null;
    if (fusion.is_removed) return getDaenaLink(fusion.path.slice(0, -1));
    return getDaenaLink(fusion.path);
  }

  return (
    <>
      <motion.div
        style={{ width: width, height: height, opacity: opacity }}
        animate={{ width: width, height: height, opacity: opacity }}
        transition={transition}
        className={styles.container}
      >
        <div className={styles.content}>
          <motion.div
            style={{ width: fusionSize, height: fusionSize }}
            animate={{ width: fusionSize, height: fusionSize }}
            transition={transition}
          >
            <Sprite
              type="fusion"
              filename={fusion.id}
              href={getDaenaSpriteLink(fusion)}
              alt={getFusionDescription(t, fusion.head_name, fusion.body_name, fusion.creators)}
              eager={true}
              fetchPriority={fetchPriority}
            />
          </motion.div>
          <div className={styles.header}>
            {renderTitle(fusion)}
            <div className={styles.types}>
              {getTypes(
                fusion.head_type_1,
                fusion.head_type_2,
                fusion.body_type_1,
                fusion.body_type_2,
              ).map((type, index) => (
                <Type type={type} key={index} />
              ))}
            </div>
          </div>
          <div className={styles.parents}>
            <div className={styles.parent}>
              <span className={styles.parentName}>{t("Head")}</span>
              <motion.div
                style={{ width: pokemonSize, height: pokemonSize }}
                animate={{
                  width: pokemonSize,
                  height: pokemonSize,
                }}
                transition={transition}
              >
                <Sprite
                  type="pokemon"
                  filename={fusion.head_pokedex_id}
                  href={hasFocus ? getDaenaLink(fusion.head_pokedex_id) : null}
                  alt={`Pokemon sprite of ${fusion.head_name}`}
                  eager={true}
                  fetchPriority={fetchPriority}
                />
              </motion.div>
            </div>
            <div className={styles.parent}>
              <span className={styles.parentName}>{t("Body")}</span>
              <motion.div
                style={{ width: pokemonSize, height: pokemonSize }}
                animate={{
                  width: pokemonSize,
                  height: pokemonSize,
                }}
                transition={transition}
              >
                <Sprite
                  type="pokemon"
                  filename={fusion.body_pokedex_id}
                  href={hasFocus ? getDaenaLink(fusion.body_pokedex_id) : null}
                  alt={`Pokemon sprite of ${fusion.body_name}`}
                  eager
                />
              </motion.div>
            </div>
          </div>
          {renderCreators(fusion.creators)}
          {renderReferences(fusion.references)}
        </div>
        <motion.div
          style={{ width: backgroundWidth, height: backgroundHeight }}
          animate={{ width: backgroundWidth, height: backgroundHeight }}
          transition={transition}
          className={styles.background}
        />
      </motion.div>
    </>
  );
}

export default VoteCard;
