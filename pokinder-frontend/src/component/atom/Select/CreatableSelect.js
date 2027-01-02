import { useTranslation } from "react-i18next";
import Creatable from "react-select/creatable";

import useSelectPortal from "../../../hook/useSelectPortal";

import styles from "./Select.module.css";

function CreatableSelect({ label, options, onChange, defaultValue }) {
  const { t } = useTranslation();
  const portal = useSelectPortal();

  function getTranslatedOptions() {
    return options.map((option) => ({
      label: t(option.label),
      value: option.value,
    }));
  }

  const translatedOptions = getTranslatedOptions();
  const translatedDefaultValue = defaultValue
    ? { label: t(defaultValue.label), value: defaultValue.value }
    : null;

  return (
    <Creatable
      className={styles.container}
      options={translatedOptions}
      onChange={onChange}
      defaultValue={translatedDefaultValue}
      aria-label={label}
      {...portal}
      classNamePrefix="select"
      isClearable
    />
  );
}

export default CreatableSelect;
