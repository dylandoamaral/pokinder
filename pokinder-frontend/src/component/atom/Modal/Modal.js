import * as motion from "motion/react-m";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { ModalContext } from "../../../context/modal";
import { moveToasts } from "../Toasts/Toasts";
import styles from "./Modal.module.css";

function Dialog({ children, title, onClose, className }) {
  const dialogRef = useRef();
  const [dialog, setDialog] = useState(null);

  useLayoutEffect(() => {
    const element = dialogRef.current;

    element.showModal();
    // NOTE: the browser focuses the first field otherwise, which opens the keyboard of a phone.
    element.focus();
    moveToasts(element);
    setDialog(element);

    return () => {
      moveToasts(document.body);
      // NOTE: give the focus back to the element which opened the modal.
      element.close();
    };
  }, []);

  function onClick(e) {
    if (e.target === e.currentTarget) onClose();
  }

  function onKeyDown(e) {
    if (e.key !== "Escape") return;

    // NOTE: a select uses Escape to close its menu, and blocks the default behavior even when closed.
    e.preventDefault();
    const isMenuOpen = e.target.getAttribute("aria-expanded") === "true";
    if (!isMenuOpen) onClose();
  }

  // NOTE: the other ways to close a dialog, like the back gesture of Android.
  function onCancel(e) {
    e.preventDefault();
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.container}
      aria-label={title}
      tabIndex={-1}
      onClick={onClick}
      onKeyDown={onKeyDown}
      onCancel={onCancel}
      data-blocks-shortcuts
    >
      <motion.div
        initial={{ y: -200, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 200, mass: 0.5 }}
        className={`${styles.modal} ${className}`}
      >
        <ModalContext.Provider value={dialog}>{children}</ModalContext.Provider>
      </motion.div>
    </dialog>
  );
}

function Modal({ isVisible, ...properties }) {
  if (!isVisible) return;

  return createPortal(<Dialog {...properties} />, document.body);
}

export default Modal;
