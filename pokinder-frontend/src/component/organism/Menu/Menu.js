import * as motion from "motion/react-m";
import { forwardRef } from "react";
import { useTranslation } from "react-i18next";
import {
  MdOutlineAdminPanelSettings,
  MdOutlineAnalytics,
  MdOutlineHowToVote,
  MdOutlineLanguage,
  MdOutlineLogin,
  MdOutlineLogout,
  MdOutlinePalette,
  MdOutlineSettings,
  MdOutlineStyle,
  MdOutlineViewCarousel,
} from "react-icons/md";
import { useNavigate } from "react-router-dom";

import { useAuthentication } from "../../../hook/useAuthentication";
import useToggle from "../../../hook/useToggle";

import Avatar from "../../atom/Avatar/Avatar";
import Separator from "../../atom/Separator/Separator";
import styles from "./Menu.module.css";
import MenuItem from "./MenuItem";
import MenuSubMenuLanguage from "./MenuSubMenuLanguage";
import MenuSubMenuTheme from "./MenuSubMenuTheme";

const Menu = forwardRef(function Menu({ onClose }, ref) {
  const { t } = useTranslation();
  const { isUser, isAdmin, username, disconnect } = useAuthentication();
  const navigate = useNavigate();

  const [showLanguageMenu, toggleShowLanguageMenu] = useToggle(false);
  const [showThemeMenu, toggleShowThemeMenu] = useToggle(false);

  function renderHeader() {
    return (
      <div className={styles.header}>
        <Avatar />
        <div>
          <div className={styles.headerText}>{t("Connected as")}</div>
          <div className={styles.headerUsername}>{isUser ? username : t("Guest")}</div>
        </div>
      </div>
    );
  }

  function renderLanguageItem() {
    return (
      <MenuItem
        name={t("Language")}
        icon={<MdOutlineLanguage />}
        hasChevron={true}
        onClick={() => toggleShowLanguageMenu()}
      />
    );
  }

  function renderThemeItem() {
    return (
      <MenuItem
        name={t("Theme")}
        icon={<MdOutlinePalette />}
        hasChevron={true}
        onClick={() => toggleShowThemeMenu()}
      />
    );
  }

  function renderContainer(items) {
    return (
      <motion.div
        className={styles.container}
        ref={ref}
        initial={{ height: 0 }}
        animate={{ height: "auto" }}
        transition={{ duration: 0.2, ease: "easeIn" }}
        data-blocks-shortcuts
      >
        {/* NOTE: a submenu covers the items, so they must not be reachable with the keyboard. */}
        <div className={styles.items} inert={showLanguageMenu || showThemeMenu}>
          {renderHeader()}
          <Separator transparent />
          {items}
        </div>
        {showLanguageMenu && <MenuSubMenuLanguage onClose={toggleShowLanguageMenu} />}
        {showThemeMenu && <MenuSubMenuTheme onClose={toggleShowThemeMenu} />}
      </motion.div>
    );
  }

  function renderNavigationItems() {
    return (
      <>
        <MenuItem name={t("Vote")} icon={<MdOutlineViewCarousel />} to="/" />
        <MenuItem name={t("Explore")} icon={<MdOutlineStyle />} to="/explore" />
        <MenuItem name={t("Analytics")} icon={<MdOutlineAnalytics />} to="/analytics" />
        <MenuItem
          name={t("Admin")}
          icon={<MdOutlineAdminPanelSettings />}
          to="/admin"
          show={isAdmin}
        />
        <Separator transparent />
      </>
    );
  }

  function renderGuestMenu() {
    return renderContainer(
      <>
        {renderNavigationItems()}
        {renderLanguageItem()}
        {renderThemeItem()}
        <Separator transparent />
        <MenuItem name={t("Log In")} icon={<MdOutlineLogin />} to="/login" />
      </>,
    );
  }

  function renderUserMenu() {
    return renderContainer(
      <>
        {renderNavigationItems()}
        <MenuItem name={t("Settings")} icon={<MdOutlineSettings />} to="/settings" />
        <MenuItem name={t("Proposals")} icon={<MdOutlineHowToVote />} to="/proposals" />
        <Separator transparent />
        {renderLanguageItem()}
        {renderThemeItem()}
        <Separator transparent />
        <MenuItem
          name={t("Log Out")}
          icon={<MdOutlineLogout />}
          onClick={() => {
            disconnect();
            onClose();
            navigate("/");
          }}
        />
      </>,
    );
  }

  return (
    <>
      <motion.div
        className={styles.background}
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.7 }}
        transition={{ duration: 0.1, ease: "easeIn" }}
      />
      <div className={styles.positioner}>{isUser ? renderUserMenu() : renderGuestMenu()}</div>
    </>
  );
});

export default Menu;
