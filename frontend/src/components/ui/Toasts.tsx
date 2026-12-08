"use client";

import { X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { isDialogOpen, isTypingTarget } from "@/lib/keyboard";
import styles from "./Toasts.module.css";

/** How long a confirmation stays on screen; errors stay until dismissed. */
export const TOAST_DURATION_MS = 8000;
/** At most this many errors, and this many confirmations, show at once. */
const MAX_TOASTS = 3;

export interface ToastInput {
  readonly message: string;
  readonly tone?: "info" | "error";
  /** Adds an Undo button. Ctrl+Z, or ⌘Z on a Mac, presses the newest one. */
  readonly undo?: () => void;
}

interface Toast extends ToastInput {
  readonly id: number;
}

type ShowToast = (toast: ToastInput) => void;

const ToastContext = createContext<ShowToast | null>(null);

export function useToast(): ShowToast {
  const show = useContext(ToastContext);

  if (show === null) {
    throw new Error("useToast must be used inside <ToastProvider>.");
  }

  return show;
}

const isError = (toast: Toast): boolean => toast.tone === "error";

/** The newest few of each kind, so confirmations can never push out an error. */
function newestOfEachKind(toasts: readonly Toast[]): Toast[] {
  const kept = new Set([
    ...toasts.filter(isError).slice(-MAX_TOASTS),
    ...toasts.filter((toast) => !isError(toast)).slice(-MAX_TOASTS),
  ]);
  return toasts.filter((toast) => kept.has(toast));
}

/** Ctrl+Z or ⌘Z, pressed once, and not meant for a text field or a dialog. */
function isUndoKey(event: KeyboardEvent): boolean {
  return (
    (event.ctrlKey || event.metaKey) &&
    !event.shiftKey &&
    !event.altKey &&
    !event.repeat &&
    !event.defaultPrevented &&
    event.key.toLowerCase() === "z" &&
    !isTypingTarget(event.target) &&
    !isDialogOpen()
  );
}

/**
 * Lets Ctrl+Z press the Undo button of the given message, so undoing doesn't mean
 * reaching the message with Tab. It works from anywhere but a text field or a dialog.
 */
function useUndoKey(
  toast: Toast | undefined,
  dismiss: (id: number) => void,
): void {
  useEffect(() => {
    if (toast?.undo === undefined) {
      return undefined;
    }
    const { id } = toast;
    const undo = toast.undo;
    let used = false;

    function onKeyDown(event: KeyboardEvent): void {
      if (used || !isUndoKey(event)) {
        return;
      }
      used = true;
      event.preventDefault();
      undo();
      dismiss(id);
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [toast, dismiss]);
}

interface ToastViewProps {
  readonly toast: Toast;
  /** True for the Undo button that Ctrl+Z presses. */
  readonly undoKey: boolean;
  readonly onDismiss: (id: number) => void;
}

function ToastView({ toast, undoKey, onDismiss }: ToastViewProps) {
  // Kept apart, so the pointer leaving never closes a message that has focus.
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;
  const error = isError(toast);

  useEffect(() => {
    if (paused || error) {
      return undefined;
    }
    const timer = setTimeout(() => onDismiss(toast.id), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [paused, error, toast.id, onDismiss]);

  return (
    <li
      className={styles.toast}
      data-tone={toast.tone ?? "info"}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setFocused(false);
        }
      }}
    >
      <p className={styles.message}>{toast.message}</p>
      {toast.undo ? (
        <button
          type="button"
          className={styles.action}
          aria-keyshortcuts={undoKey ? "Control+Z Meta+Z" : undefined}
          onClick={() => {
            toast.undo?.();
            onDismiss(toast.id);
          }}
        >
          Undo
        </button>
      ) : null}
      <button
        type="button"
        className={styles.close}
        aria-label="Dismiss notification"
        onClick={() => onDismiss(toast.id)}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </li>
  );
}

/** Shows short messages at the bottom of the screen, with an optional Undo button. */
export function ToastProvider({ children }: { readonly children: ReactNode }) {
  const [toasts, setToasts] = useState<readonly Toast[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback<ShowToast>((toast) => {
    nextId.current += 1;
    const id = nextId.current;
    setToasts((list) => newestOfEachKind([...list, { ...toast, id }]));
  }, []);

  const newestUndo = toasts.findLast((toast) => toast.undo !== undefined);
  useUndoKey(newestUndo, dismiss);

  const view = (toast: Toast) => (
    <ToastView
      key={toast.id}
      toast={toast}
      undoKey={toast === newestUndo}
      onDismiss={dismiss}
    />
  );

  return (
    <ToastContext value={show}>
      {children}
      <div className={styles.region}>
        {/* Live regions stay in the page so new messages are announced. */}
        <ol role="alert" aria-label="Errors" className={styles.list}>
          {toasts.filter(isError).map(view)}
        </ol>
        <ol role="status" aria-label="Notifications" className={styles.list}>
          {toasts.filter((toast) => !isError(toast)).map(view)}
        </ol>
      </div>
    </ToastContext>
  );
}
