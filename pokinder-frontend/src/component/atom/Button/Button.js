import { Link } from "react-router-dom";

import styles from "./Button.module.css";

export const VARIANT_FILLED_HEADER = "filled-header";
export const VARIANT_FILLED_BACKGROUND = "filled-background";
export const VARIANT_FILLED_FOREGROUND = "filled-foreground";
export const VARIANT_CALL_TO_ACTION = "call-to-action";
export const VARIANT_TEXT = "text";

/**
 * Display a button, or a link with the same look for a page (`to`) or an external website (`href`).
 */
function Button({
  onClick,
  to,
  href,
  title,
  type = "button",
  variant = VARIANT_FILLED_FOREGROUND,
  disabled = false,
  noPadding = false,
  fullWidth = false,
}) {
  const noPaddingClassName = noPadding ? styles.nopadding : styles.padding;
  const fullWidthClassName = fullWidth ? styles.fullWidth : "";

  function handleClick(e) {
    e.stopPropagation();

    if (onClick) {
      onClick(e);
    }
  }

  const properties = {
    className: `${styles.container} ${noPaddingClassName} ${fullWidthClassName}`,
    onClick: handleClick,
    style: {
      "--button-font-color": `var(--button-font-color-${variant}`,
      "--button-background-color": `var(--button-background-color-${variant})`,
      "--button-border-color": `var(--button-border-color-${variant})`,

      "--button-font-color-hover": `var(--button-font-color-hover-${variant})`,
      "--button-background-color-hover": `var(--button-background-color-hover-${variant})`,
      "--button-border-color-hover": `var(--button-border-color-hover-${variant})`,

      "--button-font-color-disabled": `var(--button-font-color-disabled-${variant})`,
      "--button-background-color-disabled": `var(--button-background-color-disabled-${variant})`,
      "--button-border-color-disabled": `var(--button-border-color-disabled-${variant})`,
    },
  };

  if (to !== undefined) {
    return (
      <Link to={to} {...properties}>
        {title}
      </Link>
    );
  }

  if (href !== undefined) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" {...properties}>
        {title}
      </a>
    );
  }

  return (
    <button type={type} disabled={disabled} {...properties}>
      {title}
    </button>
  );
}

export default Button;
