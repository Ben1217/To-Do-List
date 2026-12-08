import type { Category, Task, TaskTemplate } from "@/lib/types";

/** Test data with sensible defaults; pass only the fields a test cares about. */

export function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 1,
    title: "Task",
    description: null,
    status: "PENDING",
    priority: "MEDIUM",
    dueDate: null,
    categoryId: null,
    subtasks: [],
    position: 0,
    completedAt: null,
    createdAt: "2026-12-01T09:00:00.000Z",
    updatedAt: "2026-12-01T09:00:00.000Z",
    ...overrides,
  };
}

export function makeCategory(overrides: Partial<Category> = {}): Category {
  return { id: 1, name: "Work", color: "PURPLE", ...overrides };
}

export function makeTemplate(
  overrides: Partial<TaskTemplate> = {},
): TaskTemplate {
  return {
    id: 1,
    name: "Weekly review",
    title: "Review the week",
    description: null,
    priority: "MEDIUM",
    categoryId: null,
    subtasks: [],
    ...overrides,
  };
}

/** An ISO timestamp for a local time on a day of December 2026. */
export function decemberAt(day: number, hour = 10): string {
  return new Date(2026, 11, day, hour).toISOString();
}
