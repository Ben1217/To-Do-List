import { useId, useState, type FormEvent } from "react";
import {
  DESCRIPTION_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  todoChanges,
} from "@/lib/todo-input";
import type { Todo, TodoChanges } from "@/lib/todos";
import styles from "./TodoApp.module.css";

interface TodoEditFormProps {
  todo: Todo;
  saving: boolean;
  /** Receives only the fields that changed; an empty object means nothing did. */
  onSave: (changes: TodoChanges) => Promise<void>;
  onCancel: () => void;
}

/** Edits one to-do's title and description in place. */
export function TodoEditForm({
  todo,
  saving,
  onSave,
  onCancel,
}: TodoEditFormProps) {
  const titleId = useId();
  const descriptionId = useId();
  const [title, setTitle] = useState(todo.title);
  const [description, setDescription] = useState(todo.description ?? "");

  const canSave = title.trim() !== "" && !saving;

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();

    if (canSave) {
      void onSave(todoChanges(todo, { title, description }));
    }
  }

  return (
    <form className={styles.editForm} onSubmit={handleSubmit}>
      <div className={styles.field}>
        <label htmlFor={titleId} className={styles.label}>
          Edit title
        </label>
        <input
          id={titleId}
          className={styles.input}
          value={title}
          maxLength={TITLE_MAX_LENGTH}
          autoComplete="off"
          autoFocus
          required
          onChange={(event) => setTitle(event.target.value)}
        />
      </div>
      <div className={styles.field}>
        <label htmlFor={descriptionId} className={styles.label}>
          Edit description
        </label>
        <input
          id={descriptionId}
          className={styles.input}
          value={description}
          maxLength={DESCRIPTION_MAX_LENGTH}
          autoComplete="off"
          onChange={(event) => setDescription(event.target.value)}
        />
      </div>
      <div className={styles.actions}>
        <button
          type="submit"
          className={styles.primaryButton}
          disabled={!canSave}
        >
          Save
        </button>
        <button
          type="button"
          className={styles.button}
          disabled={saving}
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
