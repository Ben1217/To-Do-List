import { addDays, type DateKey } from "./dates";
import {
  byDueDate,
  byNewest,
  byPosition,
  byPriority,
  isCompleted,
  isOverdue,
  sortTasks,
} from "./task-views";
import { PRIORITIES, TASK_STATUSES, type Priority, type Task, type TaskStatus } from "./types";

/** The search, filters and sort order of the My Tasks view, kept in the URL. */

export type StatusFilter = "open" | "all" | TaskStatus;
export type DueFilter = "any" | "overdue" | "today" | "week" | "none";
export type SortOrder = "manual" | "due" | "priority" | "newest";
export type CategoryFilter = "any" | "none" | number;

export interface TaskFilters {
  readonly query: string;
  readonly status: StatusFilter;
  readonly priority: Priority | "any";
  readonly category: CategoryFilter;
  readonly due: DueFilter;
  readonly sort: SortOrder;
}

export const DEFAULT_FILTERS: TaskFilters = {
  query: "",
  status: "open",
  priority: "any",
  category: "any",
  due: "any",
  sort: "manual",
};

interface Option<T> {
  readonly value: T;
  readonly label: string;
}

export const STATUS_OPTIONS: readonly Option<StatusFilter>[] = [
  { value: "open", label: "To do" },
  { value: "PENDING", label: "Pending" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "COMPLETED", label: "Completed" },
  { value: "all", label: "All statuses" },
];

export const DUE_OPTIONS: readonly Option<DueFilter>[] = [
  { value: "any", label: "Any date" },
  { value: "overdue", label: "Overdue" },
  { value: "today", label: "Due today" },
  { value: "week", label: "Next 7 days" },
  { value: "none", label: "No due date" },
];

export const SORT_OPTIONS: readonly Option<SortOrder>[] = [
  { value: "manual", label: "My order" },
  { value: "due", label: "Due date" },
  { value: "priority", label: "Priority" },
  { value: "newest", label: "Newest first" },
];

const STATUS_VALUES: readonly string[] = ["open", "all", ...TASK_STATUSES];
const DUE_VALUES: readonly string[] = DUE_OPTIONS.map((option) => option.value);
const SORT_VALUES: readonly string[] = SORT_OPTIONS.map((option) => option.value);

function pick<T extends string>(
  value: string | null,
  allowed: readonly string[],
  fallback: T,
): T {
  return value !== null && allowed.includes(value) ? (value as T) : fallback;
}

function parseCategory(value: string | null): CategoryFilter {
  if (value === "none") {
    return "none";
  }
  const id = Number(value);
  return value !== null && Number.isInteger(id) && id > 0 ? id : "any";
}

/**
 * The filters without a category that no longer exists, such as one from an
 * old link, so the list and the category menu agree on what is shown.
 */
export function withKnownCategory(
  filters: TaskFilters,
  categories: readonly { readonly id: number }[],
): TaskFilters {
  const { category } = filters;
  return typeof category === "number" &&
    !categories.some((known) => known.id === category)
    ? { ...filters, category: DEFAULT_FILTERS.category }
    : filters;
}

/** Reads filters from URL search params, ignoring anything unknown. */
export function filtersFromParams(params: {
  get(name: string): string | null;
}): TaskFilters {
  return {
    query: params.get("q") ?? "",
    status: pick(params.get("status"), STATUS_VALUES, DEFAULT_FILTERS.status),
    priority: pick(params.get("priority"), PRIORITIES, DEFAULT_FILTERS.priority),
    category: parseCategory(params.get("category")),
    due: pick(params.get("due"), DUE_VALUES, DEFAULT_FILTERS.due),
    sort: pick(params.get("sort"), SORT_VALUES, DEFAULT_FILTERS.sort),
  };
}

/** The URL search string for these filters, leaving out defaults ("" when all are defaults). */
export function filtersToSearch(filters: TaskFilters): string {
  const params = new URLSearchParams();
  const set = (name: string, value: string, fallback: string): void => {
    if (value !== fallback) {
      params.set(name, value);
    }
  };

  set("q", filters.query, DEFAULT_FILTERS.query);
  set("status", filters.status, DEFAULT_FILTERS.status);
  set("priority", filters.priority, DEFAULT_FILTERS.priority);
  set("category", String(filters.category), String(DEFAULT_FILTERS.category));
  set("due", filters.due, DEFAULT_FILTERS.due);
  set("sort", filters.sort, DEFAULT_FILTERS.sort);

  const search = params.toString();
  return search === "" ? "" : `?${search}`;
}

/** True when anything but the sort order differs from the defaults. */
export function hasActiveFilters(filters: TaskFilters): boolean {
  return (
    filters.query.trim() !== "" ||
    filters.status !== DEFAULT_FILTERS.status ||
    filters.priority !== DEFAULT_FILTERS.priority ||
    filters.category !== DEFAULT_FILTERS.category ||
    filters.due !== DEFAULT_FILTERS.due
  );
}

function matchesQuery(task: Task, query: string): boolean {
  const words = query.trim().toLocaleLowerCase();
  if (words === "") {
    return true;
  }
  const text = `${task.title}\n${task.description ?? ""}`.toLocaleLowerCase();
  return text.includes(words);
}

function matchesStatus(task: Task, status: StatusFilter): boolean {
  if (status === "all") {
    return true;
  }
  if (status === "open") {
    return !isCompleted(task);
  }
  return task.status === status;
}

function matchesCategory(task: Task, category: CategoryFilter): boolean {
  if (category === "any") {
    return true;
  }
  return task.categoryId === (category === "none" ? null : category);
}

function matchesDue(task: Task, due: DueFilter, today: DateKey): boolean {
  switch (due) {
    case "any":
      return true;
    case "overdue":
      return isOverdue(task, today);
    case "today":
      return task.dueDate === today;
    case "week":
      return (
        task.dueDate !== null &&
        task.dueDate >= today &&
        task.dueDate <= addDays(today, 6)
      );
    case "none":
      return task.dueDate === null;
  }
}

const SORTS: Readonly<Record<SortOrder, Parameters<typeof sortTasks>[1][]>> = {
  manual: [byPosition],
  due: [byDueDate, byPriority, byPosition],
  priority: [byPriority, byDueDate, byPosition],
  newest: [byNewest],
};

/** The tasks that match every filter, in the chosen order. */
export function applyFilters(
  tasks: readonly Task[],
  filters: TaskFilters,
  today: DateKey,
): Task[] {
  const matching = tasks.filter(
    (task) =>
      matchesQuery(task, filters.query) &&
      matchesStatus(task, filters.status) &&
      (filters.priority === "any" || task.priority === filters.priority) &&
      matchesCategory(task, filters.category) &&
      matchesDue(task, filters.due, today),
  );

  return sortTasks(matching, ...SORTS[filters.sort]);
}
