"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { TaskDraft } from "@/lib/task-input";
import type { Task } from "@/lib/types";
import {
  useWorkspace,
  useWorkspaceActions,
} from "@/state/WorkspaceProvider";
import { TaskDialog } from "./TaskDialog";

/** Opens the task dialogs from anywhere: the Add button, a task row, a shortcut. */
export interface TaskUI {
  openNewTask(defaults?: Partial<TaskDraft>): void;
  openTask(taskId: number): void;
  confirmDelete(task: Task): void;
}

type Editor =
  | { readonly mode: "closed" }
  | { readonly mode: "new"; readonly defaults: Partial<TaskDraft> }
  | { readonly mode: "edit"; readonly taskId: number };

const CLOSED: Editor = { mode: "closed" };
const TaskUIContext = createContext<TaskUI | null>(null);

export function useTaskUI(): TaskUI {
  const ui = useContext(TaskUIContext);
  if (ui === null) {
    throw new Error("useTaskUI must be used inside <TaskUIProvider>.");
  }
  return ui;
}

export function TaskUIProvider({ children }: { readonly children: ReactNode }) {
  const { tasks } = useWorkspace();
  const { deleteTask } = useWorkspaceActions();
  const [editor, setEditor] = useState<Editor>(CLOSED);
  const [toDelete, setToDelete] = useState<Task | null>(null);

  const close = useCallback(() => setEditor(CLOSED), []);
  const ui = useMemo<TaskUI>(
    () => ({
      openNewTask: (defaults = {}) => setEditor({ mode: "new", defaults }),
      openTask: (taskId) => setEditor({ mode: "edit", taskId }),
      confirmDelete: (task) => setToDelete(task),
    }),
    [],
  );

  const editing =
    editor.mode === "edit"
      ? tasks.find((task) => task.id === editor.taskId)
      : undefined;

  async function deleteConfirmed(task: Task): Promise<null> {
    setToDelete(null);
    if (editor.mode === "edit" && editor.taskId === task.id) {
      close();
    }
    await deleteTask(task);
    return null;
  }

  return (
    <TaskUIContext value={ui}>
      {children}
      {editor.mode === "new" ? (
        <TaskDialog defaults={editor.defaults} onClose={close} />
      ) : null}
      {editing ? (
        <TaskDialog
          task={editing}
          onClose={close}
          onDelete={() => setToDelete(editing)}
        />
      ) : null}
      {toDelete ? (
        <ConfirmDialog
          title="Delete this task?"
          confirmLabel="Delete task"
          cancelLabel="Keep task"
          onCancel={() => setToDelete(null)}
          onConfirm={() => deleteConfirmed(toDelete)}
        >
          <p>
            <strong>“{toDelete.title}”</strong> and its steps will be deleted.
            You can undo this for a few seconds afterwards.
          </p>
        </ConfirmDialog>
      ) : null}
    </TaskUIContext>
  );
}
