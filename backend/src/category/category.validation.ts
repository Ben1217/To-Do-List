import { CATEGORY_COLORS } from '../common/enums';
import { oneOf, requireChanges, requiredText } from '../common/validation';
import type {
  CategoryColor,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '../graphql';

export const CATEGORY_NAME_MAX_LENGTH = 40;

/** The fields stored for a new category. */
export interface CategoryCreateData {
  name: string;
  color: CategoryColor;
}

function categoryName(value: string | null | undefined): string {
  return requiredText(value, 'Name', CATEGORY_NAME_MAX_LENGTH);
}

export function validateCreateCategory(
  input: Readonly<CreateCategoryInput>,
): CategoryCreateData {
  return {
    name: categoryName(input.name),
    color: oneOf(input.color ?? 'BLUE', CATEGORY_COLORS, 'Color'),
  };
}

export function validateUpdateCategory(
  input: Readonly<UpdateCategoryInput>,
): Partial<CategoryCreateData> {
  return requireChanges<Partial<CategoryCreateData>>({
    ...(input.name !== undefined ? { name: categoryName(input.name) } : {}),
    ...(input.color !== undefined
      ? { color: oneOf(input.color, CATEGORY_COLORS, 'Color') }
      : {}),
  });
}
