import { useTranslation } from "react-i18next";
import BaseSelect from "react-select";

import useSelectPortal from "../../../hook/useSelectPortal";

import styles from "./Select.module.css";

function Select({ label, options, onChange, defaultValue }) {
  const { t } = useTranslation();
  const portal = useSelectPortal();

  function getTranslatedOptions() {
    return options.map((option) => ({
      label: t(option.label),
      options: option.options.map((subOption) => ({
        label: t(subOption.label),
        value: subOption.value,
      })),
    }));
  }

  const translatedOptions = getTranslatedOptions();
  const translatedDefaultValue = defaultValue
    ? { label: t(defaultValue.label), value: defaultValue.value }
    : null;

  return (
    <BaseSelect
      className={styles.container}
      options={translatedOptions}
      onChange={onChange}
      defaultValue={translatedDefaultValue}
      aria-label={label}
      {...portal}
      classNamePrefix="select"
    />
  );
}

export default Select;
