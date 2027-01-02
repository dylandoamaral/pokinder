import styles from "./Panel.module.css";

function Panel({ title, titleFor = undefined, children, foreground = true }) {
  const titleClassName = foreground ? styles.title_foreground : styles.title_background;

  function renderTitle() {
    if (title === undefined) return <></>;

    const className = `${styles.title} ${titleClassName}`;

    if (titleFor === undefined) return <span className={className}>{title}</span>;

    return (
      <label className={className} htmlFor={titleFor}>
        {title}
      </label>
    );
  }

  return (
    <div className={styles.container}>
      {renderTitle()}
      {children}
    </div>
  );
}

export default Panel;
