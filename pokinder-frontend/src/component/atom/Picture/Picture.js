import { useState } from "react";
import { CgPokemon } from "react-icons/cg";

import styles from "./Picture.module.css";

function Picture({ className, src, width, height, alt, eager = false, fetchPriority = "auto" }) {
  // NOTE: Keep the source instead of a boolean, to try again when it changes.
  const [failedSrc, setFailedSrc] = useState(null);

  const getContainerStyle = () => {
    var style = {};

    if (width !== undefined) style["width"] = `${width}px`;
    if (height !== undefined) style["height"] = `${height}px`;

    return style;
  };

  function renderImage() {
    if (src === failedSrc) {
      return <CgPokemon className={styles.fallback} role="img" aria-label={alt} />;
    }

    return (
      <img
        className={styles.image}
        src={src}
        draggable="false"
        alt={alt}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={fetchPriority}
        decoding="async"
        onError={() => setFailedSrc(src)}
      ></img>
    );
  }

  return (
    <div className={className} style={getContainerStyle()}>
      {renderImage()}
    </div>
  );
}

export default Picture;
