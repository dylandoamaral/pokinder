import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation } from "react-query";
import { Link, Navigate } from "react-router-dom";

import { useAuthentication } from "../../hook/useAuthentication";

import { signup } from "../../api/pokinder";

import { buildPasswordValidators, buildUsernameValidators } from "../../utils/validators";

import Button, { VARIANT_FILLED_BACKGROUND } from "../../component/atom/Button/Button";
import Form from "../../component/atom/Form/Form";
import Heading from "../../component/atom/Heading/Heading";
import Input from "../../component/atom/Input/Input";
import { InputType } from "../../component/atom/Input/Input";
import { InputValidator, validateEmail } from "../../component/atom/Input/Input";
import Page from "../../component/organism/Page/Page";

import styles from "../../shared/style/Identification.module.css";

function Signup() {
  const { t } = useTranslation();
  const { isUser, accountId, setTokens, generateGuestToken } = useAuthentication();

  const defaultForm = {
    username: undefined,
    email: undefined,
    password: undefined,
  };

  const [form, setForm] = useState(defaultForm);

  const setUsername = (username) => setForm({ ...form, username: username });
  const setEmail = (email) => setForm({ ...form, email: email });
  const setPassword = (password) => setForm({ ...form, password: password });

  const [isUsernameValid, setIsUsernameValid] = useState(false);
  const [isEmailValid, setIsEmailValid] = useState(false);
  const [isPasswordValid, setIsPasswordValid] = useState(false);
  const [isConfirmPasswordValid, setIsConfirmPasswordValid] = useState(false);

  const isFormValid = isUsernameValid && isEmailValid && isPasswordValid && isConfirmPasswordValid;

  const { mutate: submit, isLoading } = useMutation(async () => {
    const tokens = await signup(accountId, form.username, form.email, form.password);
    setTokens({ token: tokens.token, refreshToken: tokens.refresh });
    generateGuestToken();
  });

  return (
    <Page
      name={t("Sign Up")}
      description="Create a Pokinder account to vote on Pokémon Infinite Fusion sprites."
      noindex
    >
      {isUser && <Navigate to=".." relative="path"></Navigate>}
      <div className={styles.container}>
        <Form className={styles.form} onSubmit={submit}>
          <Heading>{t("Become a trainer !")}</Heading>
          <div className={styles.inputs}>
            <Input
              title={t("Username")}
              autoComplete="username"
              placeholder={t("Ash")}
              validators={buildUsernameValidators(t)}
              setIsValid={setIsUsernameValid}
              onChange={setUsername}
              foreground={false}
            />
            <Input
              title={t("Email")}
              type={InputType.Email}
              autoComplete="email"
              placeholder={t("ash@pokemon.com")}
              validators={[new InputValidator(validateEmail, t("Email is invalid"))]}
              setIsValid={setIsEmailValid}
              onChange={setEmail}
              foreground={false}
            />
            <Input
              title={t("Password")}
              type={InputType.Password}
              autoComplete="new-password"
              validators={buildPasswordValidators(t)}
              setIsValid={setIsPasswordValid}
              onChange={setPassword}
              foreground={false}
            />
            <Input
              title={t("Confirm Password")}
              type={InputType.Secret}
              autoComplete="new-password"
              validators={[
                new InputValidator(
                  (input) => form.password === input,
                  t("Both passwords are different"),
                ),
              ]}
              setIsValid={setIsConfirmPasswordValid}
              foreground={false}
            />
          </div>
          <Button
            title={t("Sign Up")}
            disabled={!isFormValid || isLoading}
            type="submit"
            variant={VARIANT_FILLED_BACKGROUND}
          />
          <span className={styles.footer}>
            {t("Already trainer ?")}{" "}
            <Link className={styles.action} to="/login">
              {" "}
              {t("Log In")}
            </Link>
          </span>
        </Form>
      </div>
    </Page>
  );
}

export default Signup;
