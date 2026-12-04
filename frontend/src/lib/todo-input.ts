import type { NewTodo, Todo, TodoChanges } from "./todos";

/** The API's limits, from backend/src/todo/todo.validation.ts. */
export const TITLE_MAX_LENGTH = 200;
export const DESCRIPTION_MAX_LENGTH = 1000;

/** What the user has typed into a to-do's title and description fields. */
export interface TodoDraft {
  title: string;
  description: string;
}

/** A description as the API stores it: trimmed, with blank text as null. */
export function toDescription(text: string): string | null {
  const trimmed = text.trim();

  return trimmed === "" ? null : trimmed;
}

/** The new to-do a filled-in form describes. */
export function newTodo(draft: TodoDraft): NewTodo {
  return {
    title: draft.title.trim(),
    description: toDescription(draft.description),
  };
}

/** Only the fields an edit actually changed, so an update sends nothing else. */
export function todoChanges(todo: Todo, draft: TodoDraft): TodoChanges {
  const title = draft.title.trim();
  const description = toDescription(draft.description);

  return {
    ...(title === todo.title ? {} : { title }),
    ...(description === todo.description ? {} : { description }),
  };
}
