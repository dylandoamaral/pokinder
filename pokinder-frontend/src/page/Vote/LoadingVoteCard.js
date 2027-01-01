import { useEffect, useState } from "react";

import styles from "./LoadingVoteCard.module.css";
import useVoteCardRatio from "./useVoteCardRatio";

function LoadingVoteCard({ hasFocus = false, hidden = false }) {
  const ratio = useVoteCardRatio();
  const isCompact = ratio < 1;

  const defaultOpacity = hasFocus ? 1 : hidden ? 0 : 0.3;
  // The compact moving part is images taking 432px.
  const defaultHeight = 617 - 432 + 432 * ratio;

  const defaultBackgroundWidthDesktop = hasFocus ? 380 : 290;
  const defaultBackgroundWidthCompact = defaultBackgroundWidthDesktop - 40;
  const defaultBackgroundWidth = isCompact
    ? defaultBackgroundWidthCompact
    : defaultBackgroundWidthDesktop;

  const defaultBackgroundHeight = (hasFocus ? 490 : 370) * ratio;
  const defaultFusionSize = (hasFocus ? 288 : 216) * ratio;
  const defaultPokemonSize = (hasFocus ? 144 : 72) * ratio;

  const [opacity, setOpacity] = useState(defaultOpacity);
  const [backgroundWidth, setBackgroundWidth] = useState(defaultBackgroundWidth);
  const [width, setWidth] = useState(defaultBackgroundWidthDesktop);
  const [backgroundHeight, setBackgroundHeight] = useState(defaultBackgroundHeight);
  const [height, setHeight] = useState(defaultHeight);
  const [fusionSize, setFusionSize] = useState(defaultFusionSize);
  const [pokemonSize, setPokemonSize] = useState(defaultPokemonSize);

  useEffect(() => {
    setOpacity(defaultOpacity);
    setHeight(defaultHeight);
    setBackgroundWidth(defaultBackgroundWidth);
    setWidth(defaultBackgroundWidthDesktop);
    setBackgroundHeight(defaultBackgroundHeight);
    setFusionSize(defaultFusionSize);
    setPokemonSize(defaultPokemonSize);
    setPokemonSize(defaultPokemonSize);
  }, [
    hasFocus,
    defaultOpacity,
    defaultHeight,
    defaultBackgroundWidth,
    defaultBackgroundWidthDesktop,
    defaultBackgroundHeight,
    defaultFusionSize,
    defaultPokemonSize,
  ]);

  return (
    <div style={{ width: width, height: height, opacity: opacity }} className={styles.container}>
      <div className={styles.content}>
        <div className={styles.image} style={{ width: fusionSize, height: fusionSize }}>
          <div />
        </div>
        <div className={styles.header}>
          <div className={styles.title}>
            <div className={styles.name} />
            <div className={styles.path} />
          </div>
          <div className={styles.types}>
            <div className={styles.type} />
            <div className={styles.type} />
          </div>
        </div>
        <div className={styles.parents}>
          <div className={styles.parent}>
            <div className={styles.parentName} />
            <div className={styles.image} style={{ width: pokemonSize, height: pokemonSize }}>
              <div />
            </div>
          </div>
          <div className={styles.parent}>
            <div className={styles.parentName} />
            <div className={styles.image} style={{ width: pokemonSize, height: pokemonSize }}>
              <div />
            </div>
          </div>
        </div>
        <div className={styles.credit} />
      </div>
      <div
        style={{ width: backgroundWidth, height: backgroundHeight }}
        className={styles.background}
      />
    </div>
  );
}

export default LoadingVoteCard;
