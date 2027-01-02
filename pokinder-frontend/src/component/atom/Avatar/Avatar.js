import { MdOutlineAccountCircle } from "react-icons/md";

import styles from "./Avatar.module.css";

function Avatar({ children, isDefault = true }) {
  if (isDefault) {
    return <MdOutlineAccountCircle className={styles.container}>{children}</MdOutlineAccountCircle>;
  } else {
    return (
      <img className={styles.container} alt="User icon">
        {children}
      </img>
    );
  }
}

export default Avatar;
