import { useTranslation } from "react-i18next";
import { FaCheck, FaTimes } from "react-icons/fa";
import { FaStar } from "react-icons/fa6";

import styles from "./ExploreHistoryCardButton.module.css";

function ExploreHistoryCardButton({ variant, onClick, filled = false }) {
  const { t } = useTranslation();

  const variants = {
    downvote: {
      icon: <FaTimes />,
      label: "Downvote",
      style: styles.downvote,
    },
    favorite: {
      icon: <FaStar />,
      label: "Favorite",
      style: styles.favorite,
    },
    upvote: {
      icon: <FaCheck />,
      label: "Upvote",
      style: styles.upvote,
    },
  };

  const configuration = variants[variant];
  const className = filled ? configuration.style : styles.empty;

  return (
    <button
      className={`${styles.container} ${className}`}
      onClick={onClick}
      aria-label={t(configuration.label)}
      aria-pressed={filled}
    >
      {filled ? configuration.icon : null}
    </button>
  );
}

export default ExploreHistoryCardButton;
