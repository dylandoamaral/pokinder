import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { FaPlus, FaTimes } from "react-icons/fa";

import useToggle from "../../hook/useToggle";

import styles from "./ExploreMenu.module.css";
import ExploreMenuFiltersModal from "./ExploreMenuFiltersModal";
import { MODE_HISTORY, MODE_POKEDEX, MODE_RANKING, MODE_REFERENCE } from "./modes";

export default function ExploreMenu({
  defaultFilters,
  filters,
  parameters,
  setParameters,
  currentMode,
  setCurrentMode,
}) {
  const { t } = useTranslation();
  const [showModal, toggleModal] = useToggle();

  function setFilters(newFilters) {
    let newParameters = { ...parameters };

    for (const key in newFilters) {
      const defaultValue = defaultFilters[key];
      const newValue = newFilters[key];

      if (newValue === undefined || newValue === defaultValue) {
        delete newParameters[key];
      } else {
        newParameters[key] = newValue;
      }
    }

    setParameters(newParameters);
  }

  function generateFiltersData() {
    const filterChoiceData = {};

    for (const key in filters) {
      if (defaultFilters.hasOwnProperty(key) && defaultFilters[key] !== filters[key]) {
        filterChoiceData[key] = filters[key];
      }
    }

    return filterChoiceData;
  }

  const filterTexts = {
    headNameOrCategory: (value) => t("Filter head", { value: t(value) }),
    bodyNameOrCategory: (value) => t("Filter body", { value: t(value) }),
    referenceFamilyName: (value) => t("Filter reference family", { value }),
    referenceName: (value) => t("Filter reference", { value }),
    creatorName: (value) => t("Filter creator", { value }),
    downvoteEnabled: () => t("Without downvotes"),
    favoriteEnabled: () => t("Without favorites"),
    upvoteEnabled: () => t("Without upvotes"),
  };

  const filtersData = generateFiltersData();

  function renderMode(name, mode) {
    return (
      <button
        className={styles.mode}
        data-checked={mode === currentMode}
        onClick={() => {
          if (mode !== currentMode) {
            setCurrentMode(mode);
          }
        }}
      >
        {t(name)}
      </button>
    );
  }

  function renderFilter(key) {
    return (
      <motion.button
        key={key}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, y: 4 }}
        transition={{ duration: 0.15 }}
        className={styles.filter}
        onClick={() => {
          if (key === "referenceFamilyName") {
            setFilters({
              ...parameters,
              referenceFamilyName: defaultFilters["referenceFamilyName"],
              referenceName: defaultFilters["referenceName"],
            });
          } else {
            setFilters({ ...parameters, [key]: defaultFilters[key] });
          }
        }}
      >
        {filterTexts[key](filtersData[key])}
        <FaTimes />
      </motion.button>
    );
  }

  return (
    <>
      <div className={styles.container}>
        <div className={styles.filters}>
          {Object.keys(filtersData).map((key) => renderFilter(key))}
          <button className={styles.filterButton} onClick={toggleModal}>
            <FaPlus />
            {t("Add filter")}
          </button>
        </div>
        <div className={styles.modes}>
          {renderMode("Pokedex", MODE_POKEDEX)}
          {renderMode("History", MODE_HISTORY)}
          {renderMode("Reference", MODE_REFERENCE)}
          {renderMode("Ranking", MODE_RANKING)}
        </div>
      </div>
      <ExploreMenuFiltersModal
        defaultFilters={defaultFilters}
        filters={filters}
        setFilters={setFilters}
        isVisible={showModal}
        onClose={toggleModal}
      />
    </>
  );
}
