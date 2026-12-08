"use client";

import { CopyPlus, Trash2 } from "lucide-react";
import { useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import forms from "@/components/ui/forms.module.css";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/Modal";
import { dateKeyOf, formatShortDate, type DateFormat } from "@/lib/dates";
import type { Outcome } from "@/lib/errors";
import {
  draftFromTask,
  draftFromTemplate,
  EMPTY_DRAFT,
  titleError,
  toNewTask,
  toTaskChanges,
  type TaskDraft,
} from "@/lib/task-input";
import type { Task, TaskTemplate } from "@/lib/types";
import { usePreferences } from "@/lib/use-preferences";
import { useToday } from "@/lib/use-today";
import {
  useWorkspace,
  useWorkspaceActions,
} from "@/state/WorkspaceProvider";
import { SaveTemplateDialog } from "./SaveTemplateDialog";
import {
  CategoryField,
  DueDateField,
  NotesField,
  PriorityField,
  StatusField,
  TitleField,
} from "./TaskFields";
import { DraftSteps, TaskSteps } from "./TaskSteps";

interface TaskDialogProps {
  /** The task to show and edit; without one the dialog creates a task. */
  readonly task?: Task;
  readonly defaults?: Partial<TaskDraft>;
  readonly onClose: () => void;
  readonly onDelete?: () => void;
}

function historyLine(task: Task, format: DateFormat, today: string): string {
  const day = (iso: string) => formatShortDate(dateKeyOf(iso), format, today);
  const added = `Added ${day(task.createdAt)}`;
  return task.completedAt ? `${added} · Completed ${day(task.completedAt)}` : added;
}

interface TemplatePickerProps {
  readonly templates: readonly TaskTemplate[];
  readonly onPick: (template: TaskTemplate) => void;
}

function TemplatePicker({ templates, onPick }: TemplatePickerProps) {
  const id = useId();

  return (
    <div className={forms.field}>
      <label htmlFor={id} className={forms.label}>
        Start from a template <span className={forms.optional}>(optional)</span>
      </label>
      <select
        id={id}
        className={forms.select}
        defaultValue=""
        onChange={(event) => {
          const template = templates.find(
            (item) => String(item.id) === event.target.value,
          );
          if (template) {
            onPick(template);
          }
        }}
      >
        <option value="">No template</option>
        {templates.map((template) => (
          <option key={template.id} value={template.id}>
            {template.name}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Creates a task, or shows a saved one with every field ready to edit. */
export function TaskDialog({ task, defaults, onClose, onDelete }: TaskDialogProps) {
  const { addTask, saveTask } = useWorkspaceActions();
  const { categories, templates } = useWorkspace();
  const [{ dateFormat }] = usePreferences();
  const today = useToday();
  const titleRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<TaskDraft>(() =>
    task ? draftFromTask(task) : { ...EMPTY_DRAFT, ...defaults },
  );
  const [titleTouched, setTitleTouched] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const update = (changes: Partial<TaskDraft>) =>
    setDraft((current) => ({ ...current, ...changes }));

  function save(): Promise<Outcome<unknown>> {
    if (task === undefined) {
      return addTask(toNewTask(draft));
    }
    const changes = toTaskChanges(task, draft);
    return Object.keys(changes).length === 0
      ? Promise.resolve({ ok: true, value: task })
      : saveTask(task.id, changes);
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (titleError(draft.title) !== null) {
      setTitleTouched(true);
      titleRef.current?.focus();
      return;
    }
    setSaving(true);
    setFormError(null);
    const outcome = await save();
    if (outcome.ok) {
      onClose();
      return;
    }
    setFormError(outcome.message);
    setSaving(false);
  }

  const fields = { draft, update };

  return (
    <>
      <Modal
        title={task ? "Task details" : "New task"}
        description={task && today ? historyLine(task, dateFormat, today) : undefined}
        onClose={onClose}
        initialFocusRef={task ? undefined : titleRef}
      >
        <form onSubmit={(event) => void submit(event)} noValidate>
          <ModalBody>
            {!task && templates.length > 0 ? (
              <TemplatePicker
                templates={templates}
                onPick={(template) =>
                  setDraft((current) => draftFromTemplate(template, current))
                }
              />
            ) : null}
            <TitleField
              {...fields}
              inputRef={titleRef}
              showError={titleTouched}
              onBlur={() => setTitleTouched(true)}
            />
            <NotesField {...fields} />
            <PriorityField {...fields} />
            <div className={forms.row}>
              <DueDateField {...fields} />
              <CategoryField {...fields} categories={categories} />
              {task ? <StatusField {...fields} /> : null}
            </div>
            {task ? (
              <TaskSteps task={task} />
            ) : (
              <DraftSteps
                steps={draft.subtasks}
                onChange={(subtasks) => update({ subtasks })}
              />
            )}
            {formError ? (
              <p role="alert" className={forms.formError}>
                {formError}
              </p>
            ) : null}
          </ModalBody>
          <ModalFooter
            start={
              task ? (
                <>
                  <Button
                    variant="dangerGhost"
                    icon={<Trash2 size={16} aria-hidden="true" />}
                    onClick={onDelete}
                  >
                    Delete
                  </Button>
                  <Button
                    variant="ghost"
                    icon={<CopyPlus size={16} aria-hidden="true" />}
                    onClick={() => setSavingTemplate(true)}
                  >
                    Save as template
                  </Button>
                </>
              ) : undefined
            }
          >
            <Button onClick={onClose}>Cancel</Button>
            <Button
              type="submit"
              variant="primary"
              disabled={saving}
              aria-busy={saving}
            >
              {task ? "Save changes" : "Add task"}
            </Button>
          </ModalFooter>
        </form>
      </Modal>
      {task && savingTemplate ? (
        <SaveTemplateDialog
          task={task}
          onClose={() => setSavingTemplate(false)}
        />
      ) : null}
    </>
  );
}
