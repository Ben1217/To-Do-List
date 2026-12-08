"use client";

import { Plus, SlidersHorizontal } from "lucide-react";
import { useId, useRef, useState, type FormEvent } from "react";
import { Button, IconButton } from "@/components/ui/Button";
import {
  EMPTY_DRAFT,
  titleError,
  TITLE_MAX_LENGTH,
  toNewTask,
  type TaskDraft,
} from "@/lib/task-input";
import { useWorkspaceActions } from "@/state/WorkspaceProvider";
import styles from "./QuickAdd.module.css";
import { useTaskUI } from "./TaskUIProvider";

interface QuickAddProps {
  /** Fields every task added here gets, such as today's date on the Today page. */
  readonly defaults?: Partial<TaskDraft>;
  /** Says what those defaults are, e.g. ["Due today", "Work"]. */
  readonly hints?: readonly string[];
}

/** Adds a task by typing its title and pressing Enter. */
export function QuickAdd({ defaults = {}, hints = [] }: QuickAddProps) {
  const { addTask } = useWorkspaceActions();
  const { openNewTask } = useTaskUI();
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (titleError(title) !== null) {
      setError("Type a task first, then press Enter.");
      inputRef.current?.focus();
      return;
    }
    setSaving(true);
    setError(null);
    const outcome = await addTask(
      toNewTask({ ...EMPTY_DRAFT, ...defaults, title }),
    );
    setSaving(false);
    if (outcome.ok) {
      setTitle("");
    } else {
      setError(outcome.message);
    }
    inputRef.current?.focus();
  }

  const describedBy = [
    hints.length > 0 ? `${id}-hints` : "",
    error ? `${id}-error` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <form
      className={styles.quickAdd}
      onSubmit={(event) => void submit(event)}
      noValidate
    >
      <div className={styles.field}>
        <Plus size={18} aria-hidden="true" className={styles.plus} />
        <label htmlFor={id} className="visually-hidden">
          Add a task
        </label>
        <input
          id={id}
          ref={inputRef}
          className={styles.input}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Add a task…"
          maxLength={TITLE_MAX_LENGTH}
          autoComplete="off"
          enterKeyHint="done"
          aria-invalid={error !== null}
          aria-describedby={describedBy || undefined}
        />
        {hints.length > 0 ? (
          <span id={`${id}-hints`} className={styles.hints}>
            <span className="visually-hidden">New tasks here are: </span>
            {hints.map((hint) => (
              <span key={hint} className={styles.hint}>
                {hint}
              </span>
            ))}
          </span>
        ) : null}
      </div>
      <div className={styles.buttons}>
        <IconButton
          label="Add with more details"
          onClick={() => openNewTask({ ...defaults, title })}
        >
          <SlidersHorizontal size={18} aria-hidden="true" />
        </IconButton>
        <Button type="submit" variant="primary" disabled={saving}>
          Add
        </Button>
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className={styles.error}>
          {error}
        </p>
      ) : null}
    </form>
  );
}
