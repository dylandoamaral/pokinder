import { useEffect, useRef } from "react";
import { TiChevronLeft } from "react-icons/ti";

import Separator from "../../atom/Separator/Separator";
import styles from "./MenuSubMenu.module.css";

function MenuSubMenu({ title, icon, children, onClose }) {
  const headerRef = useRef();

  // NOTE: the focused item is covered by the submenu, give it the focus back once closed.
  useEffect(() => {
    const opener = document.activeElement;
    headerRef.current.focus();

    return () => opener.focus();
  }, []);

  return (
    <div className={styles.container}>
      <button ref={headerRef} className={styles.header} onClick={() => onClose()}>
        <TiChevronLeft className={styles.chevron} />
        {icon}
        {title}
      </button>
      <Separator transparent />
      {children}
    </div>
  );
}

export default MenuSubMenu;
