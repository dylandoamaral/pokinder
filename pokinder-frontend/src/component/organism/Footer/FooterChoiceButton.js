import Popup from "reactjs-popup";

import FooterButton from "./FooterButton";
import styles from "./FooterChoiceButton.module.css";

function FooterChoiceButton({ children, name, choices, current, onClick, show = true }) {
  return (
    <Popup
      trigger={
        <FooterButton name={name} show={show}>
          {children}
        </FooterButton>
      }
      closeOnDocumentClick
      position="top right"
    >
      <div className={styles.menu} data-blocks-shortcuts>
        {choices.map((choice, index) => (
          <button
            key={index}
            className={`${styles.item} ${choice === current ? styles.selected : ""}`}
            onClick={() => onClick(choice)}
            aria-pressed={choice === current}
          >
            {choice}
          </button>
        ))}
      </div>
    </Popup>
  );
}

export default FooterChoiceButton;
