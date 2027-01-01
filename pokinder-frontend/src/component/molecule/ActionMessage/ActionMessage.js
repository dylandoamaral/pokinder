import Button, { VARIANT_FILLED_BACKGROUND } from "../../atom/Button/Button";
import styles from "./ActionMessage.module.css";

function ActionMessage({ message, action, onClick }) {
  return (
    <div className={styles.container}>
      <p>{message}</p>
      <Button title={action} variant={VARIANT_FILLED_BACKGROUND} onClick={onClick} />
    </div>
  );
}

export default ActionMessage;
