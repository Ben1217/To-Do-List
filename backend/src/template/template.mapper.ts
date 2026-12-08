import { PRIORITIES } from '../common/enums';
import { storedValue } from '../common/validation';
import type { TaskTemplate as TemplateRow } from '../generated/prisma/client';
import type { TaskTemplate } from '../graphql';

function isStringList(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === 'string')
  );
}

/** Reads the stored JSON list of step titles, failing loudly if it is corrupt. */
function parseSubtasks(json: string): string[] {
  const value: unknown = JSON.parse(json);

  if (!isStringList(value)) {
    throw new Error('Unexpected template subtasks in the database.');
  }

  return value;
}

/** Turns a stored template into its GraphQL shape. */
export function toTemplate(row: TemplateRow): TaskTemplate {
  return {
    id: row.id,
    name: row.name,
    title: row.title,
    description: row.description,
    priority: storedValue(row.priority, PRIORITIES, 'template priority'),
    categoryId: row.categoryId,
    subtasks: parseSubtasks(row.subtasks),
    createdAt: row.createdAt,
  };
}
