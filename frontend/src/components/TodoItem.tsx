import { useId, useState } from "react";
import type { Todo, TodoChanges } from "@/lib/todos";
import styles from "./TodoApp.module.css";
import { TodoEditForm } from "./TodoEditForm";

interface TodoItemProps {
  todo: Todo;
  /** Each resolves to true when the API call worked. */
  onUpdate: (id: number, changes: TodoChanges) => Promise<boolean>;
  onDelete: (id: number) => Promise<boolean>;
}

/** One to-do in the list: tick it off, edit it or delete it. */
export function TodoItem({ todo, onUpdate, onDelete }: TodoItemProps) {
  const checkboxId = useId();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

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
      setEditing(false);
    }
  }

  if (editing) {
    return (
      <li className={styles.item}>
        <TodoEditForm
          todo={todo}
          saving={busy}
          onSave={save}
          onCancel={() => setEditing(false)}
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
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.button}
          aria-label={`Edit "${todo.title}"`}
          disabled={busy}
          onClick={() => setEditing(true)}
        >
          Edit
        </button>
        <button
          type="button"
          className={styles.dangerButton}
          aria-label={`Delete "${todo.title}"`}
          disabled={busy}
          onClick={() => void run(() => onDelete(todo.id))}
        >
          Delete
        </button>
      </div>
    </li>
  );
}
