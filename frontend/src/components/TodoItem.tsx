import { useEffect, useId, useRef, useState } from "react";
import { isFocusLost } from "@/lib/focus";
import type { Todo, TodoChanges } from "@/lib/todos";
import { DeleteConfirmation } from "./DeleteConfirmation";
import styles from "./TodoApp.module.css";
import { TodoEditForm } from "./TodoEditForm";

interface TodoItemProps {
  todo: Todo;
  /** Each resolves to true when the API call worked. */
  onUpdate: (id: number, changes: TodoChanges) => Promise<boolean>;
  onDelete: (id: number) => Promise<boolean>;
}

type Mode = "viewing" | "editing" | "confirmingDelete";

/** One to-do in the list: tick it off, edit it or delete it (after confirming). */
export function TodoItem({ todo, onUpdate, onDelete }: TodoItemProps) {
  const checkboxId = useId();
  const [mode, setMode] = useState<Mode>("viewing");
  const [busy, setBusy] = useState(false);
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const previousMode = useRef<Mode>("viewing");

  // Closing the edit form or the delete question removes the focused control,
  // so focus returns to the button that opened it.
  useEffect(() => {
    const leftMode = previousMode.current;
    previousMode.current = mode;

    if (mode !== "viewing" || !isFocusLost()) {
      return;
    }
    if (leftMode === "editing") {
      editButtonRef.current?.focus();
    } else if (leftMode === "confirmingDelete") {
      deleteButtonRef.current?.focus();
    }
  }, [mode]);

  /** Runs one API call with this to-do's controls disabled until it settles. */
  async function run(call: () => Promise<boolean>): Promise<boolean> {
    setBusy(true);
    const succeeded = await call();
    setBusy(false);
    return succeeded;
  }

  async function save(changes: TodoChanges): Promise<void> {
    const unchanged = Object.keys(changes).length === 0;

    if (unchanged || (await run(() => onUpdate(todo.id, changes)))) {
      setMode("viewing");
    }
  }

  async function confirmDelete(): Promise<void> {
    // Once deleted, this to-do leaves the list. If deleting failed, show the
    // Delete button again so it can be retried.
    if (!(await run(() => onDelete(todo.id)))) {
      setMode("viewing");
    }
  }

  if (mode === "editing") {
    return (
      <li className={styles.item}>
        <TodoEditForm
          todo={todo}
          saving={busy}
          onSave={save}
          onCancel={() => setMode("viewing")}
        />
      </li>
    );
  }

  return (
    <li className={todo.completed ? `${styles.item} ${styles.done}` : styles.item}>
      <input
        id={checkboxId}
        type="checkbox"
        className={styles.checkbox}
        checked={todo.completed}
        disabled={busy}
        onChange={() =>
          void run(() => onUpdate(todo.id, { completed: !todo.completed }))
        }
      />
      <div className={styles.text}>
        <label htmlFor={checkboxId} className={styles.title}>
          {todo.title}
        </label>
        {todo.description !== null && (
          <p className={styles.description}>{todo.description}</p>
        )}
      </div>
      {mode === "confirmingDelete" ? (
        <DeleteConfirmation
          title={todo.title}
          busy={busy}
          onConfirm={() => void confirmDelete()}
          onKeep={() => setMode("viewing")}
        />
      ) : (
        <div className={styles.actions}>
          <button
            ref={editButtonRef}
            type="button"
            className={styles.button}
            aria-label={`Edit "${todo.title}"`}
            disabled={busy}
            onClick={() => setMode("editing")}
          >
            Edit
          </button>
          <button
            ref={deleteButtonRef}
            type="button"
            className={styles.dangerButton}
            aria-label={`Delete "${todo.title}"`}
            disabled={busy}
            onClick={() => setMode("confirmingDelete")}
          >
            Delete
          </button>
        </div>
      )}
    </li>
  );
}
