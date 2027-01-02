import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";

import { useAuthentication } from "../../../hook/useAuthentication";

import { authorizedNavlinks } from "../../../data/navlinks";

import Avatar from "../../atom/Avatar/Avatar";
import Button, { VARIANT_CALL_TO_ACTION, VARIANT_FILLED_HEADER } from "../../atom/Button/Button";
import Logo from "../../atom/Logo/Logo";
import NavLink from "../../atom/Navlink/NavLink";
import Menu from "../Menu/Menu";
import styles from "./Header.module.css";

function Header() {
  const { t } = useTranslation();
  const { isUser, isAdmin } = useAuthentication();
  const { pathname } = useLocation();

  const menuRef = useRef();
  const menuButtonRef = useRef();
  const [showMenu, setShowMenu] = useState(false);

  useEffect(() => {
    setShowMenu(false);
  }, [pathname]);

  // NOTE: close menu when clicking outside the menu
  useEffect(() => {
    let handler = (e) => {
      if (showMenu && !menuRef.current?.contains(e.target)) {
        setShowMenu(false);
      }
    };

    document.addEventListener("mousedown", handler);

    return () => document.removeEventListener("mousedown", handler);
  });

  function onKeyDown(e) {
    if (e.key === "Escape" && showMenu) {
      setShowMenu(false);
      menuButtonRef.current.focus();
    }
  }

  function renderAvatar() {
    return (
      <div className={styles.avatar} onKeyDown={onKeyDown}>
        <button
          ref={menuButtonRef}
          className={styles.menuButton}
          onClick={() => setShowMenu(!showMenu)}
          aria-label={t("Menu")}
          aria-expanded={showMenu}
        >
          <Avatar />
        </button>
        {showMenu && <Menu ref={menuRef} onClose={() => setShowMenu(false)} />}
      </div>
    );
  }

  function renderAccount() {
    if (isUser) return <div className={styles.user}>{renderAvatar()}</div>;
    else
      return (
        <div className={styles.guest}>
          <Button title={t("Log In")} variant={VARIANT_FILLED_HEADER} to="/login" />
          <Button title={t("Sign Up")} variant={VARIANT_CALL_TO_ACTION} to="/signup" />
          {renderAvatar()}
        </div>
      );
  }

  return (
    <>
      <header className={styles.container}>
        <div className={styles.left}>
          <Link to="/" className={styles.logo}>
            <Logo />
            <span className={styles.title}>Pokinder</span>
          </Link>
        </div>
        <div className={`${styles.center} pc_only`}>
          <nav className={styles.nav}>
            {authorizedNavlinks(t, isAdmin).map((link, index) => (
              <NavLink link={link} key={index} />
            ))}
          </nav>
        </div>
        <div className={styles.right}>{renderAccount()}</div>
      </header>
    </>
  );
}

export default Header;
