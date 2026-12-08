import type { Workspace } from "@/lib/api/workspace";
import type { Positions } from "@/lib/reorder";
import type { Category, Task, TaskTemplate } from "@/lib/types";

/** Everything the app has loaded from the API, and whether loading worked. */
export interface WorkspaceState {
  readonly status: "loading" | "ready" | "error";
  readonly error: string | null;
  readonly tasks: readonly Task[];
  readonly categories: readonly Category[];
  readonly templates: readonly TaskTemplate[];
}

export type WorkspaceAction =
  | { readonly type: "loading" }
  | { readonly type: "loaded"; readonly workspace: Workspace }
  | { readonly type: "failed"; readonly message: string }
  | { readonly type: "taskSaved"; readonly task: Task }
  | { readonly type: "taskRemoved"; readonly id: number }
  | { readonly type: "positionsChanged"; readonly positions: Positions }
  | { readonly type: "categorySaved"; readonly category: Category }
  | { readonly type: "categoryRemoved"; readonly id: number }
  | { readonly type: "templateSaved"; readonly template: TaskTemplate }
  | { readonly type: "templateRemoved"; readonly id: number };

export const INITIAL_WORKSPACE: WorkspaceState = {
  status: "loading",
  error: null,
  tasks: [],
  categories: [],
  templates: [],
};

interface Named {
  readonly name: string;
}

function sortByName<T extends Named>(items: readonly T[]): T[] {
  return [...items].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
  );
}

/** Replaces the item with the same id, or adds it at the start. */
function upsert<T extends { readonly id: number }>(
  items: readonly T[],
  item: T,
): T[] {
  return items.some((existing) => existing.id === item.id)
    ? items.map((existing) => (existing.id === item.id ? item : existing))
    : [item, ...items];
}

/**
 * The loaded items, plus any the user added while they were on their way.
 * Loading only runs at the start and after a failed load, so before it
 * finishes the lists hold nothing else.
 */
function withAddedMeanwhile<T extends { readonly id: number }>(
  loaded: readonly T[],
  current: readonly T[],
): T[] {
  const loadedIds = new Set(loaded.map((item) => item.id));
  return [...loaded, ...current.filter((item) => !loadedIds.has(item.id))];
}

/**
 * Stores a task the API returned, or one put back after a refused change. A
 * task already listed keeps its place: only an order the user saves moves
 * tasks, and a task returned by an older request, or put back as it was
 * before, would otherwise undo an order saved since.
 */
function withSavedTask(tasks: readonly Task[], task: Task): Task[] {
  const shown = tasks.find((existing) => existing.id === task.id);
  return upsert(
    tasks,
    shown === undefined || shown.position === task.position
      ? task
      : { ...task, position: shown.position },
  );
}

/** Moves the given tasks to new places in the user's order, and nothing else. */
function withPositions(tasks: readonly Task[], positions: Positions): Task[] {
  return tasks.map((task) => {
    const position = positions.get(task.id);
    return position === undefined || position === task.position
      ? task
      : { ...task, position };
  });
}

function withoutCategory<T extends { readonly categoryId: number | null }>(
  items: readonly T[],
  categoryId: number,
): T[] {
  return items.map((item) =>
    item.categoryId === categoryId ? { ...item, categoryId: null } : item,
  );
}

export function workspaceReducer(
  state: WorkspaceState,
  action: WorkspaceAction,
): WorkspaceState {
  switch (action.type) {
    case "loading":
      return { ...state, status: "loading", error: null };
    case "loaded":
      return {
        status: "ready",
        error: null,
        tasks: withAddedMeanwhile(action.workspace.tasks, state.tasks),
        categories: sortByName(
          withAddedMeanwhile(action.workspace.categories, state.categories),
        ),
        templates: sortByName(
          withAddedMeanwhile(action.workspace.templates, state.templates),
        ),
      };
    case "failed":
      return { ...state, status: "error", error: action.message };
    case "taskSaved":
      return { ...state, tasks: withSavedTask(state.tasks, action.task) };
    case "taskRemoved":
      return {
        ...state,
        tasks: state.tasks.filter((task) => task.id !== action.id),
      };
    case "positionsChanged":
      return { ...state, tasks: withPositions(state.tasks, action.positions) };
    case "categorySaved":
      return {
        ...state,
        categories: sortByName(upsert(state.categories, action.category)),
      };
    case "categoryRemoved":
      return {
        ...state,
        categories: state.categories.filter(
          (category) => category.id !== action.id,
        ),
        tasks: withoutCategory(state.tasks, action.id),
        templates: withoutCategory(state.templates, action.id),
      };
    case "templateSaved":
      return {
        ...state,
        templates: sortByName(upsert(state.templates, action.template)),
      };
    case "templateRemoved":
      return {
        ...state,
        templates: state.templates.filter(
          (template) => template.id !== action.id,
        ),
      };
  }
}
