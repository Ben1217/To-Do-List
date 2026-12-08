"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import forms from "@/components/ui/forms.module.css";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/Modal";
import { TEMPLATE_NAME_MAX_LENGTH, templateFromTask } from "@/lib/task-input";
import type { Task } from "@/lib/types";
import { useWorkspaceActions } from "@/state/WorkspaceProvider";

interface SaveTemplateDialogProps {
  readonly task: Task;
  readonly onClose: () => void;
}

/** Names a template made from a task, so similar tasks can start from it. */
export function SaveTemplateDialog({ task, onClose }: SaveTemplateDialogProps) {
  const { addTemplate } = useWorkspaceActions();
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(
    task.title.slice(0, TEMPLATE_NAME_MAX_LENGTH),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (name.trim() === "") {
      setError("Give the template a name.");
      inputRef.current?.focus();
      return;
    }
    setSaving(true);
    const outcome = await addTemplate(templateFromTask(name, task));
    if (outcome.ok) {
      onClose();
      return;
    }
    setError(outcome.message);
    setSaving(false);
  }

  return (
    <Modal
      title="Save as template"
      description="New tasks made from it start with this task's title, notes, priority, category and steps."
      size="small"
      onClose={onClose}
      initialFocusRef={inputRef}
    >
      <form onSubmit={(event) => void submit(event)} noValidate>
        <ModalBody>
          <div className={forms.field}>
            <label htmlFor={id} className={forms.label}>
              Template name
            </label>
            <input
              id={id}
              ref={inputRef}
              className={forms.input}
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={TEMPLATE_NAME_MAX_LENGTH}
              autoComplete="off"
              aria-invalid={error !== null}
              aria-describedby={error ? `${id}-error` : undefined}
            />
            {error ? (
              <p id={`${id}-error`} role="alert" className={forms.error}>
                {error}
              </p>
            ) : null}
          </div>
        </ModalBody>
        <ModalFooter>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={saving}>
            Save template
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
