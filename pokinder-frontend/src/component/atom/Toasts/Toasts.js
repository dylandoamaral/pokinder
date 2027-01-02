import { createPortal } from "react-dom";
import { ToastContainer } from "react-toastify";

const container = document.createElement("div");
document.body.append(container);

/**
 * Move the toasts inside an element. An opened modal hides and disables everything outside of it.
 */
export function moveToasts(element) {
  element.append(container);
}

function Toasts() {
  return createPortal(
    <ToastContainer
      position="bottom-right"
      autoClose={1500}
      hideProgressBar={true}
      newestOnTop={false}
      closeOnClick
      rtl={false}
      pauseOnFocusLoss
      draggable
      pauseOnHover
      theme="light"
    />,
    container,
  );
}

export default Toasts;
