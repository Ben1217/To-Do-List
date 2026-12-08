"use client";

import { Flag } from "lucide-react";
import { useId, type RefObject } from "react";
import forms from "@/components/ui/forms.module.css";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { addDays } from "@/lib/dates";
import {
  DESCRIPTION_MAX_LENGTH,
  titleError,
  TITLE_MAX_LENGTH,
  type TaskDraft,
} from "@/lib/task-input";
import {
  PRIORITIES,
  PRIORITY_LABELS,
  STATUS_LABELS,
  TASK_STATUSES,
  type Category,
  type Priority,
} from "@/lib/types";
import { useToday } from "@/lib/use-today";
import styles from "./TaskDialog.module.css";

export interface FieldProps {
  readonly draft: TaskDraft;
  readonly update: (changes: Partial<TaskDraft>) => void;
}

const PRIORITY_OPTIONS = PRIORITIES.map((priority: Priority) => ({
  value: priority,
  label: PRIORITY_LABELS[priority],
  icon: (
    <Flag
      size={14}
      aria-hidden="true"
      className={styles.flag}
      data-priority={priority}
    />
  ),
}));

interface TitleFieldProps extends FieldProps {
  readonly inputRef: RefObject<HTMLInputElement | null>;
  readonly showError: boolean;
  readonly onBlur: () => void;
}

export function TitleField({
  draft,
  update,
  inputRef,
  showError,
  onBlur,
}: TitleFieldProps) {
  const id = useId();
  const error = showError ? titleError(draft.title) : null;

  return (
    <div className={forms.field}>
      <label htmlFor={id} className={forms.label}>
        Title
      </label>
      <input
        id={id}
        ref={inputRef}
        className={forms.input}
        value={draft.title}
        onChange={(event) => update({ title: event.target.value })}
        onBlur={onBlur}
        maxLength={TITLE_MAX_LENGTH}
        autoComplete="off"
        required
        aria-invalid={error !== null}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error ? (
        <p id={`${id}-error`} className={forms.error}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function NotesField({ draft, update }: FieldProps) {
  const id = useId();

  return (
    <div className={forms.field}>
      <label htmlFor={id} className={forms.label}>
        Notes <span className={forms.optional}>(optional)</span>
      </label>
      <textarea
        id={id}
        className={forms.textarea}
        value={draft.description}
        onChange={(event) => update({ description: event.target.value })}
        maxLength={DESCRIPTION_MAX_LENGTH}
        rows={3}
      />
    </div>
  );
}

export function PriorityField({ draft, update }: FieldProps) {
  return (
    <SegmentedControl
      legend="Priority"
      name="priority"
      value={draft.priority}
      options={PRIORITY_OPTIONS}
      onChange={(priority) => update({ priority })}
    />
  );
}

export function DueDateField({ draft, update }: FieldProps) {
  const id = useId();
  const today = useToday();
  const choices = today
    ? [
        { label: "Today", date: today },
        { label: "Tomorrow", date: addDays(today, 1) },
        { label: "Next week", date: addDays(today, 7) },
      ]
    : [];

  return (
    <div className={forms.field}>
      <label htmlFor={id} className={forms.label}>
        Due date <span className={forms.optional}>(optional)</span>
      </label>
      <input
        id={id}
        type="date"
        className={forms.input}
        value={draft.dueDate}
        onChange={(event) => update({ dueDate: event.target.value })}
      />
      <div className={styles.chips}>
        {choices.map((choice) => (
          <button
            key={choice.label}
            type="button"
            className={styles.chip}
            aria-pressed={draft.dueDate === choice.date}
            onClick={() => update({ dueDate: choice.date })}
          >
            {choice.label}
          </button>
        ))}
        {draft.dueDate ? (
          <button
            type="button"
            className={styles.chip}
            onClick={() => update({ dueDate: "" })}
          >
            No date
          </button>
        ) : null}
      </div>
    </div>
  );
}

interface CategoryFieldProps extends FieldProps {
  readonly categories: readonly Category[];
}

export function CategoryField({ draft, update, categories }: CategoryFieldProps) {
  const id = useId();

  return (
    <div className={forms.field}>
      <label htmlFor={id} className={forms.label}>
        Category
      </label>
      <select
        id={id}
        className={forms.select}
        value={draft.categoryId}
        onChange={(event) => update({ categoryId: event.target.value })}
      >
        <option value="">No category</option>
        {categories.map((category) => (
          <option key={category.id} value={String(category.id)}>
            {category.name}
          </option>
        ))}
      </select>
      {categories.length === 0 ? (
        <p className={forms.hint}>Add categories on the Categories page.</p>
      ) : null}
    </div>
  );
}

export function StatusField({ draft, update }: FieldProps) {
  const id = useId();

  return (
    <div className={forms.field}>
      <label htmlFor={id} className={forms.label}>
        Status
      </label>
      <select
        id={id}
        className={forms.select}
        value={draft.status}
        onChange={(event) => {
          const status = TASK_STATUSES.find(
            (value) => value === event.target.value,
          );
          if (status) {
            update({ status });
          }
        }}
      >
        {TASK_STATUSES.map((status) => (
          <option key={status} value={status}>
            {STATUS_LABELS[status]}
          </option>
        ))}
      </select>
    </div>
  );
}
