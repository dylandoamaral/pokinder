import styles from "./VoteCardReference.module.css";

function VoteCardReference({ reference }) {
  const fullName = `${reference.family_name} - ${reference.name}`;
  const otherLetters = fullName.slice(1);

  return (
    <a
      href={reference.source}
      target="_blank"
      rel="noopener noreferrer"
      className={styles.reference}
      aria-label={fullName}
    >
      <span className={styles.firstLetter}>
        <span data-other-letters={otherLetters}>{fullName.slice(0, 1)}</span>
      </span>
      <span className={styles.otherLetters}>{otherLetters}</span>
    </a>
  );
}

export default VoteCardReference;
