import styles from "./Tooltip.module.css";

function Tooltip({ children, text, below = false, fullWidth = false }) {
  const belowClassName = below ? styles.below : "";
  const fullWidthClassName = fullWidth ? styles.fullWidth : "";

  return (
    <div className={`${styles.container} ${fullWidthClassName}`}>
      {children}
      <div className={`${styles.tooltip} ${belowClassName}`}>{text}</div>
    </div>
  );
}

export default Tooltip;
