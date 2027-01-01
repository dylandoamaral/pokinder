import styles from "./Heading.module.css";

// NOTE: a page must have a single heading of level 1. When its design has no visible title, use
// `hidden` to keep one for screen readers and search engines.
function Heading({ children, align = "center", level = 1, hidden = false }) {
  const Tag = `h${level}`;

  return (
    <Tag className={hidden ? styles.hidden : styles.heading} style={{ textAlign: align }}>
      {children}
    </Tag>
  );
}

export default Heading;
