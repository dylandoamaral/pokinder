import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import AsyncCreatableSelect from "react-select/async-creatable";

import useSelectPortal from "../../../hook/useSelectPortal";

import { normalize } from "../../../utils/string";

import styles from "./Select.module.css";

function FutureCreatableSelect({
  label,
  onChange,
  futureValues,
  valueToOption,
  defaultLabel,
  updateKey,
  allOption = false,
  placeholder,
  emptyText,
  isFocused = false,
  creationText = "Create value", // NOTE: key of the translation.
  searchOptions, // NOTE: replace the default filter on the label.
}) {
  const { t } = useTranslation();
  const portal = useSelectPortal();
  const selectRef = useRef();

  // NOTE: the autoFocus property would be overridden by the modal, which takes the focus when it opens.
  useEffect(() => {
    if (isFocused) selectRef.current.focus();
  }, [isFocused]);

  const [state, setState] = useState({
    options: [],
    oldUpdateKey: updateKey,
    currentValue: null,
  });

  function filterOptions(inputValue, options) {
    if (searchOptions !== undefined) return searchOptions(inputValue, options);

    return options.filter((i) => normalize(i.label).includes(normalize(inputValue)));
  }

  function loadOptions(inputValue, callback) {
    if (state.options.length === 0 || state.oldUpdateKey !== updateKey) {
      futureValues().then((newValues) => {
        const newOptions = newValues.map((value) => valueToOption(value));

        if (allOption) newOptions.unshift({ value: "All", label: t("All") });

        // NOTE: the value picked among the previous options is not relevant anymore.
        let defaultValue = state.oldUpdateKey === updateKey ? state.currentValue : null;

        if (defaultLabel && !defaultValue) {
          const match = newOptions.find((opt) => opt.label === defaultLabel);
          if (match) {
            defaultValue = match;
            onChange(match);
          }
        }

        setState({
          options: newOptions,
          oldUpdateKey: updateKey,
          currentValue: defaultValue,
        });

        callback(filterOptions(inputValue, newOptions));
      });
    } else {
      return callback(filterOptions(inputValue, state.options));
    }
  }

  function handleItemSelectChange(option) {
    onChange(option);
    setState({ ...state, currentValue: option });
  }

  return (
    <AsyncCreatableSelect
      ref={selectRef}
      className={styles.container}
      loadOptions={loadOptions}
      defaultOptions={true}
      onChange={handleItemSelectChange}
      value={state.currentValue}
      classNamePrefix="select"
      aria-label={label}
      placeholder={placeholder}
      noOptionsMessage={() => emptyText ?? t("No options")}
      formatCreateLabel={(value) => t(creationText, { value })}
      {...portal}
      key={JSON.stringify(updateKey)}
    />
  );
}

export default FutureCreatableSelect;
