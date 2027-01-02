import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation } from "react-query";
import { toast } from "react-toastify";

import { refuseReferenceProposal } from "../../api/pokinder";

import { formatReference } from "../../utils/reference";
import { getDaenaLink } from "../../utils/website";

import Button, {
  VARIANT_FILLED_FOREGROUND,
  VARIANT_TEXT,
} from "../../component/atom/Button/Button";
import Heading from "../../component/atom/Heading/Heading";
import Modal from "../../component/atom/Modal/Modal";
import Panel from "../../component/atom/Panel/Panel";
import CreatableSelect from "../../component/atom/Select/CreatableSelect";
import Sprite from "../../component/atom/Sprite/Sprite";

import styles from "./AdminReferenceProposalModal.module.css";

const REASON_DEFAULT_LABELS = [
  "The reference is already linked.",
  "The reference doesn't exist.",
  "The reference doesn't match the fusion.",
];

function AdminRefuseReferenceProposalModal({
  isVisible,
  onClose,
  referenceProposal,
  refreshProposals,
}) {
  const { t } = useTranslation();

  const [reason, setReason] = useState(undefined);

  const { mutate: submit } = useMutation(
    async () => {
      await refuseReferenceProposal(referenceProposal.id, reason);
    },
    {
      onSuccess: () => {
        setReason(undefined);
        toast.success(t("Reference cancellation success"));
        refreshProposals();
        onClose();
      },
    },
  );

  function renderExistingReferences() {
    if (referenceProposal.fusion.references.length === 0) return <></>;

    return (
      <Panel title={t("Existing references")}>
        <ul>
          {referenceProposal.fusion.references.map((reference, key) => (
            <li key={key}>{formatReference(reference.name, reference.family.name)}</li>
          ))}
        </ul>
      </Panel>
    );
  }

  const proposeButtonDisabled = reason === undefined;

  if (referenceProposal === undefined) return <></>;

  return (
    <Modal
      title={t("Reference cancellation title")}
      className={styles.container}
      isVisible={isVisible}
      onClose={onClose}
    >
      <Heading align="left" level={2}>
        {t("Reference cancellation title")}
      </Heading>
      <Panel title={t("Fusion")}>
        <Sprite
          className={styles.sprite}
          filename={referenceProposal.fusion.id}
          href={getDaenaLink(referenceProposal.fusion.path)}
          size={144}
          type="fusion"
          alt={`Fusion sprite ${referenceProposal.fusion.path}`}
        />
      </Panel>
      <Panel title={t("Proposed reference family")}>
        <span className={styles.text}>{referenceProposal.reference_family_name}</span>
      </Panel>
      <Panel title={t("Proposed reference")}>
        <span className={styles.text}>{referenceProposal.reference_name}</span>
      </Panel>
      {renderExistingReferences()}
      <Panel title={t("Reason")}>
        <CreatableSelect
          label={t("Reason")}
          options={REASON_DEFAULT_LABELS.map((label) => ({ label: label, value: label }))}
          onChange={(option) => setReason(option.label)}
        />
      </Panel>
      <div className={styles.buttons}>
        <Button title={t("Cancel")} variant={VARIANT_TEXT} foreground onClick={onClose} />
        <Button
          title={t("Reference cancellation action")}
          variant={VARIANT_FILLED_FOREGROUND}
          disabled={proposeButtonDisabled}
          onClick={submit}
        />
      </div>
    </Modal>
  );
}

export default AdminRefuseReferenceProposalModal;
