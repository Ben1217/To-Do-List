import { toCategory } from '../category/category.mapper';
import { PRIORITIES, TASK_STATUSES } from '../common/enums';
import { storedValue } from '../common/validation';
import type { Prisma } from '../generated/prisma/client';
import type { Task } from '../graphql';

/** What every task query loads with the task: its category and its steps in order. */
export const TASK_INCLUDE = {
  category: true,
  subtasks: { orderBy: [{ position: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.TaskInclude;

/** The user's own order; among equal positions, the newest task first. */
export const TASK_ORDER = [
  { position: 'asc' },
  { id: 'desc' },
] satisfies Prisma.TaskOrderByWithRelationInput[];

export type TaskRow = Prisma.TaskGetPayload<{ include: typeof TASK_INCLUDE }>;

/** Turns a stored task (with its category and steps) into its GraphQL shape. */
export function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: storedValue(row.status, TASK_STATUSES, 'task status'),
    priority: storedValue(row.priority, PRIORITIES, 'task priority'),
    dueDate: row.dueDate,
    categoryId: row.categoryId,
    category: row.category === null ? null : toCategory(row.category),
    subtasks: row.subtasks.map(({ id, title, completed }) => ({
      id,
      title,
      completed,
    })),
    position: row.position,
    completedAt: row.completedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
