import { useTranslation } from "react-i18next";

import { flags } from "../../../asset";
import { languages } from "../../../context/internationalization";
import MenuItem from "./MenuItem";
import MenuSubMenu from "./MenuSubMenu";

function MenuSubMenuLanguage({ onClose, onAnimationComplete, isOpen }) {
  const { t, i18n } = useTranslation();

  function changeLanguage(iso) {
    localStorage.setItem("pokinderLang", iso);
    i18n.changeLanguage(iso);
  }

  function renderFlag(language) {
    return <img alt={language.lang} src={flags[language.flag]} />;
  }

  const currentLanguage = languages.find(({ iso }) => iso === i18n.language) ?? languages[0];

  return (
    <MenuSubMenu
      title={t("Language")}
      icon={renderFlag(currentLanguage)}
      onClose={onClose}
      onAnimationComplete={onAnimationComplete}
      isOpen={isOpen}
    >
      {languages.map((language) => (
        <MenuItem
          key={language.lang}
          name={t(language.lang)}
          icon={renderFlag(language)}
          onClick={() => changeLanguage(language.iso)}
        />
      ))}
    </MenuSubMenu>
  );
}

export default MenuSubMenuLanguage;
