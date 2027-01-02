import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation } from "react-query";
import { toast } from "react-toastify";

import useMediaQuery from "../../../hook/useMediaQuery";

import { addReferenceProposal, listReferenceFamilies, listReferences } from "../../../api/pokinder";

import { findCloseReferences, formatReference, searchReferences } from "../../../utils/reference";
import { normalize } from "../../../utils/string";
import { getDaenaLink } from "../../../utils/website";

import Button, { VARIANT_FILLED_FOREGROUND, VARIANT_TEXT } from "../../atom/Button/Button";
import Heading from "../../atom/Heading/Heading";
import Modal from "../../atom/Modal/Modal";
import Panel from "../../atom/Panel/Panel";
import FutureCreatableSelect from "../../atom/Select/FutureCreatableSelect";
import Sprite from "../../atom/Sprite/Sprite";
import styles from "./ReferenceProposalModal.module.css";

function ReferenceProposalModal({
  isVisible,
  onClose,
  fusionId,
  fusionPath,
  fusionReferences = [],
}) {
  const { t } = useTranslation();
  // NOTE: the focus would open the keyboard of a phone, which hides the form.
  const hasPointer = useMediaQuery("(pointer: fine)");

  const defaultForm = {
    family: undefined,
    name: undefined,
  };

  const [form, setForm] = useState(defaultForm);

  const setFamily = (family) => setForm({ ...form, family: family });

  const { mutate: submit, isLoading: isSubmitting } = useMutation(
    async () => {
      await addReferenceProposal(fusionId, form.name.label, form.family.label);
    },
    {
      onSuccess: () => {
        toast.success(t("Reference proposal success"));
        close();
      },
    },
  );

  function close() {
    setForm(defaultForm);
    onClose();
  }

  // NOTE: an existing reference gives its family, which must be selected for a new one.
  function setReference(option) {
    if (option.__isNew__ === true) {
      setForm({ family: undefined, name: option });
    } else {
      setForm({ family: optionify(option.reference.family), name: optionify(option.reference) });
    }
  }

  function optionify(value) {
    return { value: value.id, label: value.name };
  }

  function optionifyReference(reference) {
    return {
      value: reference.id,
      label: formatReference(reference.name, reference.family.name),
      reference: reference,
    };
  }

  function isReferenceExists() {
    if (form.family === undefined) return false;
    if (form.name === undefined) return false;

    for (const reference of fusionReferences) {
      const isSameFamily = normalize(reference.family_name) === normalize(form.family.label);
      const isSameName = normalize(reference.name) === normalize(form.name.label);
      if (isSameFamily && isSameName) {
        return true;
      }
    }

    return false;
  }

  function isActionDisabled() {
    if (isSubmitting) return true;
    if (form.family === undefined) return true;
    if (form.name === undefined) return true;

    return isReferenceExists();
  }

  function searchOptions(input, options) {
    if (normalize(input) === "") return [];

    const allReferences = options.map((option) => option.reference);
    const { references, hasMore } = searchReferences(input, allReferences);

    if (references.length === 0) {
      const closeReferences = findCloseReferences(input, allReferences);
      if (closeReferences.length === 0) return [];
      return [{ label: t("Did you mean"), options: closeReferences.map(optionifyReference) }];
    }

    const matches = references.map(optionifyReference);

    if (!hasMore) return matches;
    return [...matches, { value: "more", label: t("Type to see more results"), isDisabled: true }];
  }

  function renderFamily() {
    if (form.name?.__isNew__ !== true) return <></>;

    return (
      // NOTE: the family is reset with the name, so the select must be too.
      <Panel key={form.name.label} title={t("Family")}>
        <FutureCreatableSelect
          label={t("Family")}
          futureValues={listReferenceFamilies}
          valueToOption={optionify}
          onChange={setFamily}
          isFocused
        />
      </Panel>
    );
  }

  function renderExistingReferences() {
    if (fusionReferences.length === 0) return <></>;

    return (
      <Panel title={t("Existing references")}>
        <ul>
          {fusionReferences.map((reference, key) => (
            <li key={key}>{formatReference(reference.name, reference.family_name)}</li>
          ))}
        </ul>
      </Panel>
    );
  }

  function renderReferenceExists() {
    if (!isReferenceExists()) return <></>;

    return <div className={styles.warning}>{t("Reference proposal warning")}</div>;
  }

  const proposeButtonDisabled = isActionDisabled();

  return (
    <Modal
      title={t("Reference proposal title")}
      className={styles.container}
      isVisible={isVisible}
      onClose={close}
    >
      <Heading align="left" level={2}>
        {t("Reference proposal title")}
      </Heading>
      <Sprite
        className={styles.sprite}
        filename={fusionId}
        href={getDaenaLink(fusionPath)}
        size={144}
        type="fusion"
        alt={`Fusion sprite ${fusionPath}`}
      />
      {renderExistingReferences()}
      <Panel title={t("Reference")}>
        <FutureCreatableSelect
          label={t("Reference")}
          placeholder={t("Name or family")}
          emptyText={t("Type a name or a family")}
          isFocused={hasPointer}
          futureValues={listReferences}
          valueToOption={optionifyReference}
          searchOptions={searchOptions}
          creationText="Propose new reference"
          onChange={setReference}
        />
      </Panel>
      {renderFamily()}
      {renderReferenceExists()}
      <div className={styles.buttons}>
        <Button title={t("Cancel")} variant={VARIANT_TEXT} foreground onClick={close} />
        <Button
          title={t("Reference proposal action")}
          variant={VARIANT_FILLED_FOREGROUND}
          disabled={proposeButtonDisabled}
          onClick={submit}
        />
      </div>
    </Modal>
  );
}

export default ReferenceProposalModal;
