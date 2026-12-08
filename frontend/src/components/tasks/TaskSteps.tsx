"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/Button";
import forms from "@/components/ui/forms.module.css";
import type { Outcome } from "@/lib/errors";
import { MAX_SUBTASKS, SUBTASK_TITLE_MAX_LENGTH } from "@/lib/task-input";
import { subtaskProgress } from "@/lib/task-views";
import type { Subtask, Task } from "@/lib/types";
import { useWorkspaceActions } from "@/state/WorkspaceProvider";
import styles from "./TaskDialog.module.css";

interface AddStepProps {
  readonly onAdd: (title: string) => Promise<Outcome<unknown>>;
  readonly full: boolean;
}

/** A field for a new step. It sits inside the task form, so Enter must not submit it. */
function AddStep({ onAdd, full }: AddStepProps) {
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(): Promise<void> {
    const next = title.trim();
    if (next === "") {
      return;
    }
    setBusy(true);
    const outcome = await onAdd(next);
    setBusy(false);
    setError(outcome.ok ? null : outcome.message);
    if (outcome.ok) {
      setTitle("");
    }
  }

  if (full) {
    return (
      <p className={forms.hint}>A task can have up to {MAX_SUBTASKS} steps.</p>
    );
  }

  return (
    <div className={styles.addStep}>
      <input
        className={forms.input}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            void add();
          }
        }}
        placeholder="Add a step"
        aria-label="New step"
        maxLength={SUBTASK_TITLE_MAX_LENGTH}
        autoComplete="off"
      />
      <Button
        onClick={() => void add()}
        disabled={busy}
        icon={<Plus size={16} aria-hidden="true" />}
      >
        Add step
      </Button>
      {error ? (
        <p role="alert" className={`${forms.error} ${styles.fullWidth}`}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface DraftStepsProps {
  readonly steps: readonly string[];
  readonly onChange: (steps: readonly string[]) => void;
}

/** The steps of a task that has not been created yet. */
export function DraftSteps({ steps, onChange }: DraftStepsProps) {
  return (
    <fieldset className={forms.fieldset}>
      <legend className={forms.legend}>
        Steps <span className={forms.optional}>(optional)</span>
      </legend>
      {steps.length > 0 ? (
        <ul role="list" className={styles.steps}>
          {steps.map((step, index) => (
            <li key={`${index}-${step}`} className={styles.step}>
              <span className={styles.stepBullet} aria-hidden="true" />
              <span className={styles.stepText}>{step}</span>
              <IconButton
                label={`Remove step “${step}”`}
                onClick={() => onChange(steps.filter((_, at) => at !== index))}
              >
                <X size={16} aria-hidden="true" />
              </IconButton>
            </li>
          ))}
        </ul>
      ) : null}
      <AddStep
        full={steps.length >= MAX_SUBTASKS}
        onAdd={async (title) => {
          onChange([...steps, title]);
          return { ok: true, value: title };
        }}
      />
    </fieldset>
  );
}

interface StepItemProps {
  readonly task: Task;
  readonly step: Subtask;
}

/** A saved step: tick it, rename it in place, or remove it. */
function StepItem({ task, step }: StepItemProps) {
  const { toggleSubtask, renameSubtask, deleteSubtask } = useWorkspaceActions();
  const [title, setTitle] = useState(step.title);
  const [error, setError] = useState<string | null>(null);

  async function rename(): Promise<void> {
    const next = title.trim();
    if (next === "" || next === step.title) {
      setTitle(step.title);
      return;
    }
    const outcome = await renameSubtask(step.id, next);
    setError(outcome.ok ? null : outcome.message);
    if (!outcome.ok) {
      setTitle(step.title);
    }
  }

  return (
    <li className={styles.step} data-completed={step.completed || undefined}>
      <input
        type="checkbox"
        className={styles.stepCheck}
        checked={step.completed}
        onChange={() => void toggleSubtask(task, step)}
        aria-label={`Done: ${step.title}`}
      />
      <input
        className={styles.stepTitle}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        onBlur={() => void rename()}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
        aria-label={`Rename step “${step.title}”`}
        maxLength={SUBTASK_TITLE_MAX_LENGTH}
      />
      <IconButton
        label={`Remove step “${step.title}”`}
        onClick={() => void deleteSubtask(task, step)}
      >
        <X size={16} aria-hidden="true" />
      </IconButton>
      {error ? (
        <p role="alert" className={`${forms.error} ${styles.fullWidth}`}>
          {error}
        </p>
      ) : null}
    </li>
  );
}

/** The steps of a saved task. Each change is saved at once. */
export function TaskSteps({ task }: { readonly task: Task }) {
  const { addSubtask } = useWorkspaceActions();
  const progress = subtaskProgress(task);

  return (
    <fieldset className={forms.fieldset}>
      <legend className={forms.legend}>
        Steps
        {progress.total > 0 ? (
          <span className={forms.optional}>
            {" "}
            · {progress.done} of {progress.total} done
          </span>
        ) : null}
      </legend>
      {task.subtasks.length > 0 ? (
        <ul role="list" className={styles.steps}>
          {task.subtasks.map((step) => (
            <StepItem key={step.id} task={task} step={step} />
          ))}
        </ul>
      ) : null}
      <AddStep
        full={task.subtasks.length >= MAX_SUBTASKS}
        onAdd={(title) => addSubtask(task.id, title)}
      />
      <p className={forms.hint}>Steps are saved as soon as you change them.</p>
    </fieldset>
  );
}
