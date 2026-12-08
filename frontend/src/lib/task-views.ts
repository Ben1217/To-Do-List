import { addDays, dateKeyOf, type DateKey } from "./dates";
import type { Priority, Task } from "./types";

/** Which tasks belong in each view, and in what order. All functions are pure. */

const PRIORITY_RANK: Readonly<Record<Priority, number>> = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

type Comparator = (a: Task, b: Task) => number;

export function isCompleted(task: Task): boolean {
  return task.status === "COMPLETED";
}

export function isOverdue(task: Task, today: DateKey): boolean {
  return !isCompleted(task) && task.dueDate !== null && task.dueDate < today;
}

export function isDueToday(task: Task, today: DateKey): boolean {
  return !isCompleted(task) && task.dueDate === today;
}

export function isUpcoming(task: Task, today: DateKey): boolean {
  return !isCompleted(task) && task.dueDate !== null && task.dueDate > today;
}

/** The local day a task was completed on, or null when it is not completed. */
export function completionDay(task: Task): DateKey | null {
  if (!isCompleted(task)) {
    return null;
  }

  return dateKeyOf(task.completedAt ?? task.updatedAt);
}

export const byPriority: Comparator = (a, b) =>
  PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];

/** Earliest due date first; tasks without one last. */
export const byDueDate: Comparator = (a, b) => {
  if (a.dueDate === b.dueDate) {
    return 0;
  }
  if (a.dueDate === null) {
    return 1;
  }
  if (b.dueDate === null) {
    return -1;
  }
  return a.dueDate < b.dueDate ? -1 : 1;
};

/** The user's own order, as the API returns it. */
export const byPosition: Comparator = (a, b) =>
  a.position - b.position || b.id - a.id;

export const byNewest: Comparator = (a, b) =>
  b.createdAt.localeCompare(a.createdAt) || b.id - a.id;

const byRecentlyCompleted: Comparator = (a, b) =>
  (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt);

export function sortTasks(
  tasks: readonly Task[],
  ...comparators: readonly Comparator[]
): Task[] {
  return [...tasks].sort((a, b) => {
    for (const compare of comparators) {
      const result = compare(a, b);
      if (result !== 0) {
        return result;
      }
    }
    return 0;
  });
}

export interface TodayGroups {
  readonly overdue: Task[];
  readonly dueToday: Task[];
  readonly completedToday: Task[];
}

export function groupToday(tasks: readonly Task[], today: DateKey): TodayGroups {
  return {
    overdue: sortTasks(
      tasks.filter((task) => isOverdue(task, today)),
      byDueDate,
      byPriority,
      byPosition,
    ),
    dueToday: sortTasks(
      tasks.filter((task) => isDueToday(task, today)),
      byPriority,
      byPosition,
    ),
    completedToday: sortTasks(
      tasks.filter((task) => completionDay(task) === today),
      byRecentlyCompleted,
    ),
  };
}

export interface DailyProgress {
  readonly done: number;
  readonly total: number;
  readonly percent: number;
}

/**
 * Today's progress: tasks completed today, out of those plus the tasks still
 * open that are due today or overdue.
 */
export function dailyProgress(
  tasks: readonly Task[],
  today: DateKey,
): DailyProgress {
  const done = tasks.filter((task) => completionDay(task) === today).length;
  const remaining = tasks.filter(
    (task) => isOverdue(task, today) || isDueToday(task, today),
  ).length;
  const total = done + remaining;

  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}

export interface DateGroup {
  readonly date: DateKey;
  readonly tasks: Task[];
}

function groupByDay(
  tasks: readonly Task[],
  dayOf: (task: Task) => DateKey,
): DateGroup[] {
  const days = [...new Set(tasks.map(dayOf))];

  return days.map((date) => ({
    date,
    tasks: tasks.filter((task) => dayOf(task) === date),
  }));
}

/** Open tasks due after today, grouped by day, soonest first. */
export function groupUpcoming(
  tasks: readonly Task[],
  today: DateKey,
): DateGroup[] {
  const upcoming = sortTasks(
    tasks.filter((task) => isUpcoming(task, today)),
    byDueDate,
    byPriority,
    byPosition,
  );

  return groupByDay(upcoming, (task) => task.dueDate ?? today);
}

/** Completed tasks grouped by the day they were completed, most recent first. */
export function groupCompleted(tasks: readonly Task[]): DateGroup[] {
  const completed = sortTasks(tasks.filter(isCompleted), byRecentlyCompleted);

  return groupByDay(completed, (task) => completionDay(task) ?? "");
}

/** Open tasks due within the next `days` days (today included), soonest first. */
export function dueWithin(
  tasks: readonly Task[],
  today: DateKey,
  days: number,
): Task[] {
  const last = addDays(today, days - 1);

  return sortTasks(
    tasks.filter(
      (task) =>
        !isCompleted(task) &&
        task.dueDate !== null &&
        task.dueDate >= today &&
        task.dueDate <= last,
    ),
    byDueDate,
    byPriority,
    byPosition,
  );
}

export interface TaskCounts {
  readonly open: number;
  readonly today: number;
  readonly overdue: number;
  readonly upcoming: number;
  readonly completed: number;
}

export function countTasks(tasks: readonly Task[], today: DateKey): TaskCounts {
  const count = (test: (task: Task) => boolean): number =>
    tasks.filter(test).length;

  return {
    open: count((task) => !isCompleted(task)),
    today: count((task) => isDueToday(task, today) || isOverdue(task, today)),
    overdue: count((task) => isOverdue(task, today)),
    upcoming: count((task) => isUpcoming(task, today)),
    completed: count(isCompleted),
  };
}

export function subtaskProgress(task: Task): { done: number; total: number } {
  return {
    done: task.subtasks.filter((subtask) => subtask.completed).length,
    total: task.subtasks.length,
  };
}
