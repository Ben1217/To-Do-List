import type { CategoryColor, Priority, TaskStatus } from '../graphql';

/** The values of the GraphQL enums, for checking input and stored text. */
export const TASK_STATUSES: readonly TaskStatus[] = [
  'PENDING',
  'IN_PROGRESS',
  'COMPLETED',
];

export const PRIORITIES: readonly Priority[] = ['LOW', 'MEDIUM', 'HIGH'];

export const CATEGORY_COLORS: readonly CategoryColor[] = [
  'GRAY',
  'RED',
  'ORANGE',
  'GREEN',
  'TEAL',
  'BLUE',
  'PURPLE',
  'PINK',
];
