import styles from "./TodoApp.module.css";

interface DeleteConfirmationProps {
  title: string;
  busy: boolean;
  onConfirm: () => void;
  onKeep: () => void;
}

/**
 * Asks before a to-do is deleted, because deleting cannot be undone. Keep gets
 * focus as the safe choice, and sits where the Delete button was, so a
 * double-click on Delete does not delete straight away.
 */
export function DeleteConfirmation({
  title,
  busy,
  onConfirm,
  onKeep,
}: DeleteConfirmationProps) {
  return (
    <div
      role="group"
      aria-label={`Delete "${title}"?`}
      className={styles.actions}
    >
      <span className={styles.confirmText}>Delete this to-do?</span>
      <button
        type="button"
        className={styles.dangerButton}
        disabled={busy}
        onClick={onConfirm}
      >
        Delete
      </button>
      <button
        type="button"
        className={styles.button}
        disabled={busy}
        autoFocus
        onClick={onKeep}
      >
        Keep
      </button>
    </div>
  );
}
