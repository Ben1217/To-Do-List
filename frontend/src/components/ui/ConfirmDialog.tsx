"use client";

import { useRef, useState, type ReactNode } from "react";
import { Button } from "./Button";
import { Modal, ModalBody, ModalFooter } from "./Modal";
import forms from "./forms.module.css";

interface ConfirmDialogProps {
  readonly title: string;
  readonly children: ReactNode;
  /** Names the action, e.g. "Delete task". */
  readonly confirmLabel: string;
  /** Names the safe choice, e.g. "Keep task". It has focus when the dialog opens. */
  readonly cancelLabel: string;
  /** Runs the action; resolve with an error message to keep the dialog open and show it. */
  readonly onConfirm: () => Promise<string | null>;
  readonly onCancel: () => void;
}

/** Asks before an action that cannot be undone, naming the item and both choices. */
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm(): Promise<void> {
    setBusy(true);
    setError(null);
    const message = await onConfirm();
    if (message !== null) {
      setError(message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title={title}
      size="small"
      onClose={onCancel}
      initialFocusRef={cancelRef}
    >
      <ModalBody>
        <div className={forms.prose}>{children}</div>
        {error ? (
          <p role="alert" className={forms.formError}>
            {error}
          </p>
        ) : null}
      </ModalBody>
      <ModalFooter>
        <Button ref={cancelRef} onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button
          variant="danger"
          onClick={() => void confirm()}
          disabled={busy}
          aria-busy={busy}
        >
          {confirmLabel}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
