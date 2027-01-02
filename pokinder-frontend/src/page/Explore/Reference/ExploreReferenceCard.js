import { useTranslation } from "react-i18next";
import { MdOpenInNew } from "react-icons/md";

import ExploreCard from "../ExploreCard";
import styles from "./ExploreReferenceCard.module.css";

export default function ExploreReferenceCard({
  fusionId,
  fusionPath,
  fusionIsRemoved,
  fusionName,
  fusionHeadName,
  fusionBodyName,
  fusionReferences,
  fusionReferenceName,
  fusionReferenceLink,
  fusionReferenceProposer,
}) {
  const { t } = useTranslation();

  function getReferenceFontSize(name) {
    const wordCount = name.trim().split(/\s+/).length;
    const nameLength = name.length;

    const maxCharacterPerWords = 15;

    if (nameLength > 30) return "0.75rem";

    if (nameLength > wordCount * maxCharacterPerWords) return "0.75rem";
    else return "1rem";
  }

  return (
    <ExploreCard
      fusionId={fusionId}
      fusionPath={fusionPath}
      fusionIsRemoved={fusionIsRemoved}
      fusionName={fusionName}
      fusionHeadName={fusionHeadName}
      fusionBodyName={fusionBodyName}
      fusionReferences={fusionReferences}
    >
      <div className={styles.details}>
        <a
          className={styles.reference}
          style={{ "--font-size-local": getReferenceFontSize(fusionReferenceName) }}
          href={fusionReferenceLink}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
        >
          {fusionReferenceName} <MdOpenInNew className={styles.icon} />
        </a>
      </div>
      <div className={styles.credit}>
        {t("Discovered by", { proposer: fusionReferenceProposer })}
      </div>
    </ExploreCard>
  );
}
