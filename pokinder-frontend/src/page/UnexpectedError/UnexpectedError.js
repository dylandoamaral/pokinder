import { useTranslation } from "react-i18next";

import ActionMessage from "../../component/molecule/ActionMessage/ActionMessage";
import Page from "../../component/organism/Page/Page";

function UnexpectedError() {
  const { t } = useTranslation();

  return (
    <Page
      name={t("Unexpected error")}
      description="An unexpected error happened on this Pokinder page."
      noindex
    >
      <ActionMessage
        message={t("An unexpected error happened")}
        action={t("Reload the page")}
        onClick={() => window.location.reload()}
      />
    </Page>
  );
}

export default UnexpectedError;
