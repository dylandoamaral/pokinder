import styles from "./VoteCardReference.module.css";

function VoteCardReference({ reference }) {
  const fullName = `${reference.family_name} - ${reference.name}`;

  return (
    <a
      href={reference.source}
      target="_blank"
      rel="noopener noreferrer"
      className={styles.reference}
      aria-label={fullName}
    >
      <span>{fullName.slice(0, 1)}</span>
      <span className={styles.otherLetters}>{fullName.slice(1)}</span>
    </a>
  );
}

export default VoteCardReference;
