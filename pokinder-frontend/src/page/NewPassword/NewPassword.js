import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation } from "react-query";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";

import { useAuthentication } from "../../hook/useAuthentication";

import { changePassword } from "../../api/pokinder";

import { buildPasswordValidators } from "../../utils/validators";

import Button, { VARIANT_FILLED_BACKGROUND } from "../../component/atom/Button/Button";
import Form from "../../component/atom/Form/Form";
import Heading from "../../component/atom/Heading/Heading";
import Input from "../../component/atom/Input/Input";
import { InputValidator } from "../../component/atom/Input/Input";
import { InputType } from "../../component/atom/Input/Input";
import Page from "../../component/organism/Page/Page";

import styles from "../../shared/style/Identification.module.css";

function NewPassword() {
  const { t } = useTranslation();
  const { isUser, disconnect } = useAuthentication();
  const navigate = useNavigate();

  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [password, setPassword] = useState();

  const [isPasswordValid, setIsPasswordValid] = useState(false);
  const [isConfirmPasswordValid, setIsConfirmPasswordValid] = useState(false);

  const isFormValid = isPasswordValid && isConfirmPasswordValid;

  const { mutate: submit, isLoading } = useMutation(
    async () => {
      await changePassword(token, password);
    },
    {
      onSuccess: () => {
        toast.success(t("The password is changed"));
        navigate("/login");
      },
    },
  );

  if (isUser) {
    disconnect();
  }

  return (
    <Page
      name={t("New Password")}
      description="Choose a new password for your Pokinder account."
      noindex
    >
      {token === null && <Navigate to=".." relative="path"></Navigate>}
      <div className={styles.container}>
        <Form className={styles.form} onSubmit={submit}>
          <Heading>{t("Change your password")}</Heading>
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
              new InputValidator((input) => password === input, t("Both passwords are different")),
            ]}
            setIsValid={setIsConfirmPasswordValid}
            foreground={false}
          />
          <Button
            title={t("Change password")}
            variant={VARIANT_FILLED_BACKGROUND}
            disabled={!isFormValid || isLoading}
            type="submit"
          />
          <span className={styles.footer}>
            {t("Don't need a new password ?")}{" "}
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

export default NewPassword;
