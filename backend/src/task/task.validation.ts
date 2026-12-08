import { BadRequestException } from '@nestjs/common';
import { PRIORITIES, TASK_STATUSES } from '../common/enums';
import {
  isCalendarDate,
  oneOf,
  optionalText,
  requireChanges,
  requiredText,
  textList,
} from '../common/validation';
import type {
  CreateTaskInput,
  Priority,
  TaskStatus,
  UpdateSubtaskInput,
  UpdateTaskInput,
} from '../graphql';

export const TITLE_MAX_LENGTH = 200;
export const DESCRIPTION_MAX_LENGTH = 2000;
export const SUBTASK_TITLE_MAX_LENGTH = 200;
export const MAX_SUBTASKS = 50;
export const MAX_REORDER_IDS = 1000;

/** The fields stored for a new task. */
export interface TaskCreateData {
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: Priority;
  dueDate: string | null;
  categoryId: number | null;
  subtasks: string[];
}

/** The fields an update changes; a missing key means "leave it as it is". */
export type TaskUpdateData = Partial<Omit<TaskCreateData, 'subtasks'>>;

/** The fields a subtask update changes. */
export interface SubtaskUpdateData {
  title?: string;
  completed?: boolean;
}

export function taskTitle(value: string | null | undefined): string {
  return requiredText(value, 'Title', TITLE_MAX_LENGTH);
}

export function taskDescription(
  value: string | null | undefined,
): string | null {
  return optionalText(value, 'Description', DESCRIPTION_MAX_LENGTH);
}

export function subtaskTitle(value: string | null | undefined): string {
  return requiredText(value, 'Subtask', SUBTASK_TITLE_MAX_LENGTH);
}

export function subtaskTitles(
  values: readonly string[] | null | undefined,
): string[] {
  return textList(values, 'Subtask', SUBTASK_TITLE_MAX_LENGTH, MAX_SUBTASKS);
}

/** A due date as stored: a real calendar day, or null for "no deadline". */
export function toDueDate(value: string | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (!isCalendarDate(value)) {
    throw new BadRequestException(
      'Due date must be a calendar day written YYYY-MM-DD.',
    );
  }

  return value;
}

export function validateCreateTask(
  input: Readonly<CreateTaskInput>,
): TaskCreateData {
  return {
    title: taskTitle(input.title),
    description: taskDescription(input.description),
    status: oneOf(input.status ?? 'PENDING', TASK_STATUSES, 'Status'),
    priority: oneOf(input.priority ?? 'MEDIUM', PRIORITIES, 'Priority'),
    dueDate: toDueDate(input.dueDate),
    categoryId: input.categoryId ?? null,
    subtasks: subtaskTitles(input.subtasks),
  };
}

/** Checks only the fields that were sent. null clears description, dueDate and categoryId. */
export function validateUpdateTask(
  input: Readonly<UpdateTaskInput>,
): TaskUpdateData {
  return requireChanges<TaskUpdateData>({
    ...(input.title !== undefined ? { title: taskTitle(input.title) } : {}),
    ...(input.description !== undefined
      ? { description: taskDescription(input.description) }
      : {}),
    ...(input.status !== undefined
      ? { status: oneOf(input.status, TASK_STATUSES, 'Status') }
      : {}),
    ...(input.priority !== undefined
      ? { priority: oneOf(input.priority, PRIORITIES, 'Priority') }
      : {}),
    ...(input.dueDate !== undefined
      ? { dueDate: toDueDate(input.dueDate) }
      : {}),
    ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
  });
}

export function validateUpdateSubtask(
  input: Readonly<UpdateSubtaskInput>,
): SubtaskUpdateData {
  if (input.completed === null) {
    throw new BadRequestException('Completed must be true or false.');
  }

  return requireChanges<SubtaskUpdateData>({
    ...(input.title !== undefined ? { title: subtaskTitle(input.title) } : {}),
    ...(input.completed !== undefined ? { completed: input.completed } : {}),
  });
}

/** Checks the new order of tasks: at least one id, no repeats, not too many. */
export function validateReorderIds(ids: readonly number[]): number[] {
  if (ids.length === 0) {
    throw new BadRequestException('Send at least one task id.');
  }
  if (ids.length > MAX_REORDER_IDS) {
    throw new BadRequestException(
      `Reorder at most ${MAX_REORDER_IDS} tasks at a time.`,
    );
  }
  if (new Set(ids).size !== ids.length) {
    throw new BadRequestException('Each task id may appear only once.');
  }

  return [...ids];
}
