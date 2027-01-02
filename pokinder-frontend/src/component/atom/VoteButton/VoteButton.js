import { useAnimate } from "motion/react";
import * as motion from "motion/react-m";
import { useTranslation } from "react-i18next";
import { FaCheck, FaTimes, FaUndo } from "react-icons/fa";
import {
  FaRegSquareCaretDown,
  FaRegSquareCaretLeft,
  FaRegSquareCaretRight,
  FaRegSquareCaretUp,
  FaStar,
} from "react-icons/fa6";

import useIsMobile from "../../../hook/useIsMobile";
import useShortcut from "../../../hook/useShortcut";

import styles from "./VoteButton.module.css";

function VoteButton({ variant, onClick, disabled = false }) {
  const { t } = useTranslation();
  const [scope, animate] = useAnimate();
  const [isMobile] = useIsMobile();

  const variants = {
    undo: {
      buttonIcon: <FaUndo className={styles.undo} />,
      keyboardIcon: <FaRegSquareCaretDown />,
      keyboardKey: "ArrowDown",
      label: "Change last vote",
    },
    downvote: {
      buttonIcon: <FaTimes className={styles.downvote} />,
      keyboardIcon: <FaRegSquareCaretLeft />,
      keyboardKey: "ArrowLeft",
      label: "Downvote",
    },
    favorite: {
      buttonIcon: <FaStar className={styles.favorite} />,
      keyboardIcon: <FaRegSquareCaretUp />,
      keyboardKey: "ArrowUp",
      label: "Favorite",
    },
    upvote: {
      buttonIcon: <FaCheck className={styles.upvote} />,
      keyboardIcon: <FaRegSquareCaretRight />,
      keyboardKey: "ArrowRight",
      label: "Upvote",
    },
  };

  const animations = disabled
    ? {}
    : {
        rest: { scale: 1, y: 0 },
        hover: { scale: 1.1, y: -4 },
        tap: { scale: 0.9, y: 4 },
      };

  const transition = { duration: 0.15 };

  const configuration = variants[variant];

  useShortcut(configuration.keyboardKey, async () => {
    if (disabled) return;

    const voted = onClick();

    if (!voted) return;

    await animate(scope.current, animations.tap, transition);
    await animate(scope.current, animations.rest, transition);
  });

  function renderIndication() {
    if (isMobile) return <></>;

    return (
      <div className={styles.information}>
        <span className={styles.or}>{t("Or")} </span>
        {configuration.keyboardIcon}
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <motion.button
        ref={scope}
        variants={animations}
        initial="rest"
        whileTap="tap"
        whileHover="hover"
        transition={transition}
        className={styles.button}
        onClick={onClick}
        disabled={disabled}
        aria-label={t(configuration.label)}
      >
        {configuration.buttonIcon}
      </motion.button>
      {renderIndication()}
    </div>
  );
}

export default VoteButton;
