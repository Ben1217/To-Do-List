import type { ComponentPropsWithRef, ReactNode } from "react";
import styles from "./Button.module.css";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "dangerGhost";
export type ButtonSize = "medium" | "small";

/** The class names of a button, for links that should look like one. */
export function buttonClassName(
  variant: ButtonVariant = "secondary",
  size: ButtonSize = "medium",
  extra?: string,
): string {
  return [styles.button, styles[variant], styles[size], extra]
    .filter(Boolean)
    .join(" ");
}

interface ButtonProps extends ComponentPropsWithRef<"button"> {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly icon?: ReactNode;
}

export function Button({
  variant,
  size,
  icon,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClassName(variant, size, className)}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

interface IconButtonProps
  extends Omit<ComponentPropsWithRef<"button">, "aria-label"> {
  /** What the button does, read by screen readers and shown as a tooltip. */
  readonly label: string;
  readonly variant?: "ghost" | "dangerGhost";
  readonly children: ReactNode;
}

/** A square button that shows only an icon; `label` names it. */
export function IconButton({
  label,
  variant = "ghost",
  className,
  children,
  type = "button",
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={buttonClassName(
        variant,
        "medium",
        `${styles.icon} ${className ?? ""}`,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
