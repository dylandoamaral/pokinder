import { useId, useState } from "react";
import { IconContext } from "react-icons";
import { FaCheck, FaTimes } from "react-icons/fa";

import Panel from "../Panel/Panel";
import styles from "./Input.module.css";

function Input({
  title = undefined,
  placeholder = undefined,
  defaultValue = undefined,
  foreground = true,
  type = InputType.Text,
  autoComplete = undefined,
  required = true,
  validators = [],
  setIsValid = (_) => {},
  onChange = () => {},
  forceSpacer = false,
}) {
  const inputId = useId();
  const errorId = useId();

  const [inputValue, setInputValue] = useState(defaultValue);

  const isInvalid = retrieveUnresolvedValidator(inputValue) !== undefined;

  const handleInputChange = (e) => {
    const value = e.target.value === "" ? undefined : e.target.value;
    setInputValue(value);
    setIsValid(value === undefined ? false : retrieveUnresolvedValidator(value) === undefined);
    onChange(value);
  };

  function retrieveUnresolvedValidator(input) {
    if (input === undefined) return undefined;

    for (const validator of validators) {
      if (!validator.isValid(input)) {
        return validator;
      }
    }

    return undefined;
  }

  function renderValidator() {
    if (validators.length === 0 || inputValue === undefined) return;

    if (retrieveUnresolvedValidator(inputValue) === undefined) {
      return (
        <IconContext.Provider value={{ size: 16 }}>
          <FaCheck className={styles.ok} />
        </IconContext.Provider>
      );
    } else {
      return (
        <IconContext.Provider value={{ size: 16 }}>
          <FaTimes className={styles.ko} />
        </IconContext.Provider>
      );
    }
  }

  function renderErrorMessage() {
    if (validators.length === 0 && !forceSpacer) return;

    if (inputValue === undefined) {
      return <div className={styles.errorSpacer} />;
    }

    const validator = retrieveUnresolvedValidator(inputValue);

    if (validator === undefined) {
      return <div className={styles.errorSpacer} />;
    }

    return (
      <div id={errorId} className={styles.error}>
        {validator.message}
      </div>
    );
  }

  return (
    <Panel title={title} titleFor={inputId} foreground={foreground}>
      <div className={styles.box}>
        <input
          id={inputId}
          className={styles.input}
          value={defaultValue}
          onChange={handleInputChange}
          required={required}
          placeholder={placeholder}
          type={HTML_TYPES[type]}
          autoComplete={autoComplete}
          aria-invalid={isInvalid}
          aria-describedby={isInvalid ? errorId : undefined}
        />
        {renderValidator()}
      </div>
      {renderErrorMessage()}
    </Panel>
  );
}

export const InputType = {
  Text: 0,
  Secret: 1,
  Password: 2,
  Email: 3,
};

const HTML_TYPES = {
  [InputType.Text]: "text",
  [InputType.Secret]: "password",
  [InputType.Password]: "password",
  [InputType.Email]: "email",
};

export class InputValidator {
  constructor(predicate, message) {
    this.predicate = predicate;
    this.message = message;
  }

  isValid(input) {
    return this.predicate(input);
  }
}

export function validateEmail(email) {
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailPattern.test(email);
}

export default Input;
