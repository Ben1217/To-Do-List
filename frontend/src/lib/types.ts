/** The data the to-do API works with, as the frontend uses it. Dates are strings. */

export type TaskStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED";
export type Priority = "LOW" | "MEDIUM" | "HIGH";
export type CategoryColor =
  | "GRAY"
  | "RED"
  | "ORANGE"
  | "GREEN"
  | "TEAL"
  | "BLUE"
  | "PURPLE"
  | "PINK";

export const TASK_STATUSES: readonly TaskStatus[] = [
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
];
export const PRIORITIES: readonly Priority[] = ["LOW", "MEDIUM", "HIGH"];
export const CATEGORY_COLORS: readonly CategoryColor[] = [
  "BLUE",
  "TEAL",
  "GREEN",
  "ORANGE",
  "RED",
  "PINK",
  "PURPLE",
  "GRAY",
];

export const STATUS_LABELS: Readonly<Record<TaskStatus, string>> = {
  PENDING: "Pending",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
};

export const PRIORITY_LABELS: Readonly<Record<Priority, string>> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
};

export const COLOR_LABELS: Readonly<Record<CategoryColor, string>> = {
  GRAY: "Grey",
  RED: "Red",
  ORANGE: "Orange",
  GREEN: "Green",
  TEAL: "Teal",
  BLUE: "Blue",
  PURPLE: "Purple",
  PINK: "Pink",
};

export interface Subtask {
  readonly id: number;
  readonly title: string;
  readonly completed: boolean;
}

export interface Task {
  readonly id: number;
  readonly title: string;
  readonly description: string | null;
  readonly status: TaskStatus;
  readonly priority: Priority;
  /** A calendar day, YYYY-MM-DD, or null when the task has no deadline. */
  readonly dueDate: string | null;
  readonly categoryId: number | null;
  readonly subtasks: readonly Subtask[];
  /** The user's own order: lower numbers come first. */
  readonly position: number;
  readonly completedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface Category {
  readonly id: number;
  readonly name: string;
  readonly color: CategoryColor;
}

export interface TaskTemplate {
  readonly id: number;
  readonly name: string;
  readonly title: string;
  readonly description: string | null;
  readonly priority: Priority;
  readonly categoryId: number | null;
  readonly subtasks: readonly string[];
}

/** The fields of a new task. */
export interface NewTask {
  readonly title: string;
  readonly description: string | null;
  readonly status: TaskStatus;
  readonly priority: Priority;
  readonly dueDate: string | null;
  readonly categoryId: number | null;
  readonly subtasks: readonly string[];
}

/** The fields an update changes; a missing key leaves that field as it is. */
export type TaskChanges = Partial<Omit<NewTask, "subtasks">>;

export interface NewCategory {
  readonly name: string;
  readonly color: CategoryColor;
}

export type CategoryChanges = Partial<NewCategory>;

export interface NewTemplate {
  readonly name: string;
  readonly title: string;
  readonly description: string | null;
  readonly priority: Priority;
  readonly categoryId: number | null;
  readonly subtasks: readonly string[];
}
