import { useEffect, useState } from "react";
import { CgPokemon } from "react-icons/cg";

import styles from "./Picture.module.css";

// The time to wait before each new attempt to load an image.
const RETRY_DELAYS = [1000, 3000, 10000];

function Picture({ className, src, width, height, alt, eager = false, fetchPriority = "auto" }) {
  // NOTE: Keep the source with its failures, to start again when it changes.
  const [failure, setFailure] = useState({ src: null, count: 0, isWaiting: false });

  const failureCount = failure.src === src ? failure.count : 0;
  const isWaiting = failure.src === src && failure.isWaiting;

  useEffect(() => {
    if (!isWaiting) return;

    const timeout = setTimeout(
      () => setFailure({ src, count: failureCount, isWaiting: false }),
      RETRY_DELAYS[failureCount - 1],
    );

    return () => clearTimeout(timeout);
  }, [src, failureCount, isWaiting]);

  function onError() {
    const count = failureCount + 1;

    setFailure({ src, count, isWaiting: count <= RETRY_DELAYS.length });
  }

  const getContainerStyle = () => {
    var style = {};

    if (width !== undefined) style["width"] = `${width}px`;
    if (height !== undefined) style["height"] = `${height}px`;

    return style;
  };

  function renderImage() {
    // NOTE: Removing the failed image makes the browser request it again once added back.
    if (isWaiting) return null;

    if (failureCount > RETRY_DELAYS.length) {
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
        onError={onError}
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
