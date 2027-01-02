import { useRef, useState } from "react";
import { FaExternalLinkAlt } from "react-icons/fa";

import useEventListener from "../../hook/useEventListener";
import useIsTouch from "../../hook/useIsTouch";

import styles from "./VoteCardReference.module.css";

function VoteCardReference({ reference }) {
  const isTouch = useIsTouch();
  const [isUnfolded, setIsUnfolded] = useState(false);
  const link = useRef(null);

  const fullName = `${reference.family_name} - ${reference.name}`;
  const otherLetters = fullName.slice(1);

  // NOTE: There is no hover on a touch screen, so the first tap shows the name and the second one opens the link.
  function onClick(event) {
    if (!isTouch || isUnfolded) return;

    event.preventDefault();
    setIsUnfolded(true);
  }

  useEventListener("pointerdown", (event) => {
    if (!link.current?.contains(event.target)) setIsUnfolded(false);
  });

  const className = [styles.reference, !isTouch && styles.hoverable, isUnfolded && styles.unfolded]
    .filter(Boolean)
    .join(" ");

  return (
    <a
      ref={link}
      href={reference.source}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      onClick={onClick}
      aria-label={fullName}
      aria-expanded={isTouch ? isUnfolded : undefined}
    >
      <span className={styles.firstLetter}>
        <span data-other-letters={otherLetters}>{fullName.slice(0, 1)}</span>
      </span>
      <span className={styles.otherLetters}>{otherLetters}</span>
      {isUnfolded && <FaExternalLinkAlt className={styles.linkIcon} />}
    </a>
  );
}

export default VoteCardReference;
