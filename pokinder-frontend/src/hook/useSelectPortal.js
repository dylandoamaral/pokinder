import { useContext } from "react";

import { ModalContext } from "../context/modal";

/**
 * Properties of a select allowing its menu to overflow from the panel of a modal.
 */
export default function useSelectPortal() {
  const modal = useContext(ModalContext);

  return {
    // NOTE: everything outside of an opened modal is hidden behind it and can't be clicked.
    menuPortalTarget: modal ?? document.body,
    styles: { menuPortal: (base) => ({ ...base, zIndex: 9999 }) },
  };
}
