"use client";

import { X } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { IconButton } from "./Button";
import styles from "./Modal.module.css";

export const MAIN_CONTENT_ID = "main-content";

interface ModalProps {
  readonly title: string;
  readonly description?: ReactNode;
  /** Called for Escape and the close button; the parent then stops rendering the modal. */
  readonly onClose: () => void;
  readonly children: ReactNode;
  readonly size?: "small" | "medium";
  /** "start" slides the modal in from the left edge, as a menu drawer. */
  readonly placement?: "center" | "start";
  /** The control to focus when the modal opens; otherwise the first one. */
  readonly initialFocusRef?: RefObject<HTMLElement | null>;
}

/** Returns focus to the control that opened the modal, or to the page's main area. */
function restoreFocus(opener: HTMLElement | null): void {
  if (opener?.isConnected) {
    opener.focus();
    return;
  }
  document.getElementById(MAIN_CONTENT_ID)?.focus();
}

/**
 * A modal dialog built on <dialog>: it is open while rendered, keeps keyboard
 * focus inside, closes with Escape, and gives focus back when it closes.
 */
export function Modal({
  title,
  description,
  onClose,
  children,
  size = "medium",
  placement = "center",
  initialFocusRef,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) {
      return undefined;
    }

    const active = document.activeElement;
    if (
      openerRef.current === null &&
      active instanceof HTMLElement &&
      !dialog.contains(active)
    ) {
      openerRef.current = active;
    }
    if (!dialog.open) {
      dialog.showModal();
    }
    initialFocusRef?.current?.focus();

    return () => restoreFocus(openerRef.current);
  }, [initialFocusRef]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      data-size={size}
      data-placement={placement}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClose={onClose}
    >
      <div className={styles.panel}>
        <header className={styles.header}>
          <div className={styles.heading}>
            <h2 id={titleId} className={styles.title}>
              {title}
            </h2>
            {description ? (
              <div id={descriptionId} className={styles.description}>
                {description}
              </div>
            ) : null}
          </div>
          <IconButton label="Close" onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </IconButton>
        </header>
        {children}
      </div>
    </dialog>
  );
}

/** The scrolling middle of a modal. */
export function ModalBody({ children }: { readonly children: ReactNode }) {
  return <div className={styles.body}>{children}</div>;
}

/** The buttons along the bottom of a modal; `start` holds secondary actions on the left. */
export function ModalFooter({
  children,
  start,
}: {
  readonly children: ReactNode;
  readonly start?: ReactNode;
}) {
  return (
    <footer className={styles.footer}>
      {start ? <div className={styles.footerStart}>{start}</div> : null}
      <div className={styles.footerEnd}>{children}</div>
    </footer>
  );
}
