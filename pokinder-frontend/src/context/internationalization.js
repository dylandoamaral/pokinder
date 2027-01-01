import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import enTranslation from "../lang/en.json";
import frTranslation from "../lang/fr.json";

// NOTE: flag from https://github.com/HatScripts/circle-flags, copied in asset/flag with its license.
export const languages = [
  { flag: "gb", iso: "en", lang: "English", translation: enTranslation },
  { flag: "fr", iso: "fr", lang: "Français", translation: frTranslation },
];

const loadResources = () => {
  const resources = {};

  for (const language of languages) {
    resources[language.iso] = {
      translation: language.translation,
    };
  }

  return resources;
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

export const initInternationalization = () => {
  const resources = loadResources();

  i18n.on("languageChanged", (iso) => {
    document.documentElement.lang = iso;
  });

  i18n.use(initReactI18next).init({
    resources,
    lng: localStorage.getItem("pokinderLang") || findBrowserLanguageIso(),
    fallbackLng: languages[0].iso,
    interpolation: {
      escapeValue: false,
    },
  });
};
