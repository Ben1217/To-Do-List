import type {
  NewTask,
  NewTemplate,
  Priority,
  Task,
  TaskChanges,
  TaskStatus,
  TaskTemplate,
} from "./types";

/** The API's limits, from backend/src/task, category and template validation. */
export const TITLE_MAX_LENGTH = 200;
export const DESCRIPTION_MAX_LENGTH = 2000;
export const SUBTASK_TITLE_MAX_LENGTH = 200;
export const MAX_SUBTASKS = 50;
export const CATEGORY_NAME_MAX_LENGTH = 40;
export const TEMPLATE_NAME_MAX_LENGTH = 60;

/** What the user has entered in the task form. Empty text means "none". */
export interface TaskDraft {
  readonly title: string;
  readonly description: string;
  readonly status: TaskStatus;
  readonly priority: Priority;
  readonly dueDate: string;
  readonly categoryId: string;
  readonly subtasks: readonly string[];
}

export const EMPTY_DRAFT: TaskDraft = {
  title: "",
  description: "",
  status: "PENDING",
  priority: "MEDIUM",
  dueDate: "",
  categoryId: "",
  subtasks: [],
};

function optionalText(text: string): string | null {
  const trimmed = text.trim();
  return trimmed === "" ? null : trimmed;
}

function optionalId(value: string): number | null {
  return value === "" ? null : Number(value);
}

export function draftFromTask(task: Task): TaskDraft {
  return {
    title: task.title,
    description: task.description ?? "",
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate ?? "",
    categoryId: task.categoryId === null ? "" : String(task.categoryId),
    subtasks: [],
  };
}

/** Fills a draft from a template, keeping the draft's status and due date. */
export function draftFromTemplate(
  template: TaskTemplate,
  base: TaskDraft,
): TaskDraft {
  return {
    ...base,
    title: template.title,
    description: template.description ?? "",
    priority: template.priority,
    categoryId: template.categoryId === null ? "" : String(template.categoryId),
    subtasks: template.subtasks,
  };
}

export function toNewTask(draft: TaskDraft): NewTask {
  return {
    title: draft.title.trim(),
    description: optionalText(draft.description),
    status: draft.status,
    priority: draft.priority,
    dueDate: optionalText(draft.dueDate),
    categoryId: optionalId(draft.categoryId),
    subtasks: draft.subtasks.map((title) => title.trim()).filter(Boolean),
  };
}

/** Only the fields an edit actually changed, so an update sends nothing else. */
export function toTaskChanges(task: Task, draft: TaskDraft): TaskChanges {
  const next = toNewTask(draft);
  const changed = (key: keyof TaskChanges): boolean => next[key] !== task[key];

  return {
    ...(changed("title") ? { title: next.title } : {}),
    ...(changed("description") ? { description: next.description } : {}),
    ...(changed("status") ? { status: next.status } : {}),
    ...(changed("priority") ? { priority: next.priority } : {}),
    ...(changed("dueDate") ? { dueDate: next.dueDate } : {}),
    ...(changed("categoryId") ? { categoryId: next.categoryId } : {}),
  };
}

/** The message to show under the title field, or null when the title is fine. */
export function titleError(title: string): string | null {
  return title.trim() === "" ? "Give the task a title." : null;
}

/** A template that starts new tasks like this one, with the same steps. */
export function templateFromTask(name: string, task: Task): NewTemplate {
  return {
    name: name.trim(),
    title: task.title,
    description: task.description,
    priority: task.priority,
    categoryId: task.categoryId,
    subtasks: task.subtasks.map((subtask) => subtask.title),
  };
}
