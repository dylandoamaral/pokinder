import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import enTranslation from "../lang/en.json";

// NOTE: flag from https://github.com/HatScripts/circle-flags, copied in asset/flag with its license.
// NOTE: English is always included, as it replaces a language that can't be loaded.
export const languages = [
  { flag: "gb", iso: "en", lang: "English" },
  { flag: "fr", iso: "fr", lang: "Français", load: () => import("../lang/fr.json") },
];

// Used by i18next to get the translations of a language the first time it is displayed.
const translationLoader = {
  type: "backend",
  // NOTE: i18next expects a promise only when the function has two parameters.
  read: async (iso, _namespace) => {
    const { default: translation } = await languages
      .find((language) => language.iso === iso)
      .load();
    return translation;
  },
};

export const findLanguageName = (iso) => {
  for (const language of languages) {
    if (language.iso === iso) return language.lang;
  }

  return "English";
};

export const findLanguageIso = (lang) => {
  for (const language of languages) {
    if (language.lang === lang) return language.iso;
  }

  return "en";
};

// NOTE: browser languages are sorted by preference and can have a region, such as "fr-CA".
const findBrowserLanguageIso = () => {
  return navigator.languages
    .map((browserLanguage) => browserLanguage.split("-")[0])
    .find((iso) => languages.some((language) => language.iso === iso));
};

/**
 * The returned promise is resolved when the texts are ready to be displayed.
 */
export const initInternationalization = () => {
  i18n.on("languageChanged", (iso) => {
    document.documentElement.lang = iso;
  });

  return i18n
    .use(translationLoader)
    .use(initReactI18next)
    .init({
      resources: { en: { translation: enTranslation } },
      partialBundledLanguages: true,
      lng: localStorage.getItem("pokinderLang") || findBrowserLanguageIso(),
      fallbackLng: languages[0].iso,
      interpolation: {
        escapeValue: false,
      },
    });
};
