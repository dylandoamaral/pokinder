import { InputValidator } from "../component/atom/Input/Input";

// NOTE: the backend applies the same rules, keep them synchronized with account_model.py.
const USERNAME_MIN_LENGTH = 4;
const USERNAME_MAX_LENGTH = 20;

const PASSWORD_MIN_LENGTH = 7;
// NOTE: bcrypt ignores everything after 72 bytes, some characters take several bytes.
const PASSWORD_MAX_BYTES = 72;

function countBytes(input) {
  return new TextEncoder().encode(input).length;
}

export function buildUsernameValidators(t) {
  return [
    new InputValidator((input) => input.length >= USERNAME_MIN_LENGTH, t("Username is too short")),
    new InputValidator((input) => input.length <= USERNAME_MAX_LENGTH, t("Username is too long")),
    new InputValidator((input) => !input.startsWith(" "), t("Username cannot start with a space")),
    new InputValidator((input) => !input.endsWith(" "), t("Username cannot end with a space")),
    new InputValidator(
      (input) => /^[a-zA-Z0-9_]+$/.test(input),
      t("Username can only contain letters, numbers, and underscores"),
    ),
  ];
}

export function buildPasswordValidators(t) {
  return [
    new InputValidator((input) => input.length >= PASSWORD_MIN_LENGTH, t("Password is too short")),
    new InputValidator(
      (input) => countBytes(input) <= PASSWORD_MAX_BYTES,
      t("Password is too long"),
    ),
    new InputValidator(
      (input) => /(?=.*[a-z])/.test(input),
      t("Password must contain at least one lowercase letter"),
    ),
    new InputValidator(
      (input) => /(?=.*[A-Z])/.test(input),
      t("Password must contain at least one uppercase letter"),
    ),
    new InputValidator(
      (input) => /(?=.*\d)/.test(input),
      t("Password must contain at least one number"),
    ),
    new InputValidator(
      (input) => /(?=.*[!@#$%^&*()_+[\]{};':"\\|,.<>/?-])/.test(input),
      t("Password must contain at least one special character"),
    ),
  ];
}
