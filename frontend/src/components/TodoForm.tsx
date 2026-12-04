import { useId, useState, type FormEvent, type Ref } from "react";
import {
  DESCRIPTION_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  newTodo,
} from "@/lib/todo-input";
import type { NewTodo } from "@/lib/todos";
import styles from "./TodoApp.module.css";

interface TodoFormProps {
  /** Resolves to true when the to-do was added, so the form can clear itself. */
  onCreate: (input: NewTodo) => Promise<boolean>;
  /** Blocks adding (typing still works), e.g. until the list has loaded. */
  disabled: boolean;
  /** Lets the list move focus to the Title field, e.g. after the last to-do is deleted. */
  titleInputRef?: Ref<HTMLInputElement>;
}

/** The form that adds a to-do. Keeps what was typed when adding fails. */
export function TodoForm({ onCreate, disabled, titleInputRef }: TodoFormProps) {
  const titleId = useId();
  const descriptionId = useId();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const canSubmit = title.trim() !== "" && !saving && !disabled;

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    if (!canSubmit) {
      return;
    }

    setSaving(true);
    const added = await onCreate(newTodo({ title, description }));
    setSaving(false);

    if (added) {
      setTitle("");
      setDescription("");
    }
  }

  return (
    <form
      className={styles.form}
      aria-label="Add a to-do"
      onSubmit={(event) => void handleSubmit(event)}
    >
      <div className={styles.field}>
        <label htmlFor={titleId} className={styles.label}>
          Title
        </label>
        <input
          ref={titleInputRef}
          id={titleId}
          className={styles.input}
          value={title}
          maxLength={TITLE_MAX_LENGTH}
          autoComplete="off"
          required
          onChange={(event) => setTitle(event.target.value)}
        />
      </div>
      <div className={styles.field}>
        <label htmlFor={descriptionId} className={styles.label}>
          Description (optional)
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
      <button
        type="submit"
        className={styles.primaryButton}
        disabled={!canSubmit}
      >
        Add
      </button>
    </form>
  );
}
