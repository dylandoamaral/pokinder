import { TiChevronRight } from "react-icons/ti";
import { Link } from "react-router-dom";

import styles from "./MenuItem.module.css";

function MenuItem({ name, icon, to, onClick, show = true, hasChevron = false }) {
  if (!show) return <></>;

  const content = (
    <>
      <div className={styles.label}>
        {icon}
        {name}
      </div>
      {hasChevron && <TiChevronRight className={styles.chevron} />}
    </>
  );

  if (to !== undefined) {
    return (
      <Link className={styles.container} to={to} onClick={onClick}>
        {content}
      </Link>
    );
  }

  return (
    <button className={styles.container} onClick={onClick}>
      {content}
    </button>
  );
}

export default MenuItem;
