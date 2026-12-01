import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FaPlus } from "react-icons/fa";
import { Link } from "react-router-dom";

import { useAuthentication } from "../../hook/useAuthentication";
import useIsMobile from "../../hook/useIsMobile";

import { fusionUrl } from "../../utils/fusion";
import { getName, getTypes } from "../../utils/pokemon";
import { getDaenaLink } from "../../utils/website";

import Sprite from "../../component/atom/Sprite/Sprite";
import Tooltip from "../../component/atom/Tooltip/Tooltip";
import Type from "../../component/atom/Type/Type";

import styles from "./VoteCard.module.css";
import VoteCardReference from "./VoteCardReference";

function VoteCard({ fusion, transition, onReferenceButtonClick, hasFocus = false }) {
  const { t } = useTranslation();
  const { isUser } = useAuthentication();

  const MOBILE_RATIO = 0.75;

  const [isMobile] = useIsMobile();

  const defaultOpacity = hasFocus ? 1 : 0.3;
  // NOTE: The mobile moving part is images taking 432px.
  const defaultHeight = isMobile ? 617 - 432 + 432 * MOBILE_RATIO : 617;

  const defaultBackgroundWidthDesktop = hasFocus ? 380 : 290;
  const defaultBackgroundWidthMobile = defaultBackgroundWidthDesktop - 40;
  const defaultBackgroundWidth = isMobile
    ? defaultBackgroundWidthMobile
    : defaultBackgroundWidthDesktop;

  const defaultBackgroundHeightDesktop = hasFocus ? 490 : 370;
  const defaultBackgroundHeightMobile = defaultBackgroundHeightDesktop * MOBILE_RATIO;
  const defaultBackgroundHeight = isMobile
    ? defaultBackgroundHeightMobile
    : defaultBackgroundHeightDesktop;

  const defaultFusionSizeDesktop = hasFocus ? 288 : 216;
  const defaultFusionSizeMobile = defaultFusionSizeDesktop * MOBILE_RATIO;
  const defaultFusionSize = isMobile ? defaultFusionSizeMobile : defaultFusionSizeDesktop;

  const defaultPokemonSizeDesktop = hasFocus ? 144 : 72;
  const defaultPokemonSizeMobile = defaultPokemonSizeDesktop * MOBILE_RATIO;
  const defaultPokemonSize = isMobile ? defaultPokemonSizeMobile : defaultPokemonSizeDesktop;

  const defaultReferenceTopPosition = isMobile ? 150 : 144;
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
          <div className={`${styles.referenceButton} ${styles.referenceButtonLocked}`}>
            <FaPlus className={styles.referenceButtonIcon} />
          </div>
        </Tooltip>
      );
    } else {
      return (
        <div
          className={`${styles.referenceButton} ${styles.referenceButtonUnlocked}`}
          onClick={() => onReferenceButtonClick()}
        >
          <FaPlus className={styles.referenceButtonIcon} />
        </div>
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

  function renderFusionSprite() {
    const sprite = (
      <Sprite
        type="fusion"
        filename={fusion.id}
        href={null}
        alt={`Fusion sprite from ${fusion.body_name} and ${fusion.head_name}`}
        eager
        fetchPriority={fetchPriority}
      />
    );

    if (!hasFocus) return sprite;

    return (
      <Link to={fusionUrl(fusion.path, fusion.id, fusion.head_name, fusion.body_name)}>
        {sprite}
      </Link>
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
            {renderFusionSprite()}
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
