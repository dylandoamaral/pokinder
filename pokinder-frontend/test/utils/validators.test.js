import { buildPasswordValidators, buildUsernameValidators } from "../../src/utils/validators";

function retrieveErrors(validators, input) {
  return validators.filter((validator) => !validator.isValid(input)).map(({ message }) => message);
}

describe("Test cases for buildUsernameValidators", () => {
  const validators = buildUsernameValidators((text) => text);

  it.each(["Ash_", "a".repeat(20)])("%s should be valid", (username) => {
    expect(retrieveErrors(validators, username)).toEqual([]);
  });

  it.each([
    ["Ash", "Username is too short"],
    ["a".repeat(21), "Username is too long"],
    ["ash@pokemon.com", "Username can only contain letters, numbers, and underscores"],
  ])("%s should be invalid", (username, error) => {
    expect(retrieveErrors(validators, username)).toEqual([error]);
  });
});

describe("Test cases for buildPasswordValidators", () => {
  const validators = buildPasswordValidators((text) => text);

  it.each(["Short-1", "Password-1" + "a".repeat(62), "Password-1" + "é".repeat(31)])(
    "%s should be valid",
    (password) => {
      expect(retrieveErrors(validators, password)).toEqual([]);
    },
  );

  it.each([
    ["Abcd-1", "Password is too short"],
    ["Password-1" + "a".repeat(63), "Password is too long"],
    ["Password-1" + "é".repeat(32), "Password is too long"],
    ["password-1", "Password must contain at least one uppercase letter"],
  ])("%s should be invalid", (password, error) => {
    expect(retrieveErrors(validators, password)).toEqual([error]);
  });
});
