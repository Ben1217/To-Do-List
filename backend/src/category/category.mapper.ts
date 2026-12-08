import { CATEGORY_COLORS } from '../common/enums';
import { storedValue } from '../common/validation';
import type { Category as CategoryRow } from '../generated/prisma/client';
import type { Category } from '../graphql';

/** Turns a stored category into its GraphQL shape. */
export function toCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    color: storedValue(row.color, CATEGORY_COLORS, 'category color'),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
