import { graphqlRequest } from "../graphql";
import {
  CATEGORY_COLORS,
  type Category,
  type CategoryChanges,
  type NewCategory,
} from "../types";
import { asRecord, isNumber, isString, oneOf, read } from "./parse";

export const CATEGORY_FIELDS = "id name color";

export function parseCategory(value: unknown): Category {
  const source = asRecord(value);

  return {
    id: read(source, "id", isNumber),
    name: read(source, "name", isString),
    color: read(source, "color", oneOf(CATEGORY_COLORS)),
  };
}

async function categoryMutation(
  field: string,
  query: string,
  variables: Record<string, unknown>,
): Promise<Category> {
  const data = await graphqlRequest(query, variables);

  return parseCategory(data[field]);
}

export function createCategory(input: NewCategory): Promise<Category> {
  return categoryMutation(
    "createCategory",
    `mutation CreateCategory($input: CreateCategoryInput!) { createCategory(input: $input) { ${CATEGORY_FIELDS} } }`,
    { input },
  );
}

export function updateCategory(
  id: number,
  changes: CategoryChanges,
): Promise<Category> {
  return categoryMutation(
    "updateCategory",
    `mutation UpdateCategory($id: Int!, $input: UpdateCategoryInput!) { updateCategory(id: $id, input: $input) { ${CATEGORY_FIELDS} } }`,
    { id, input: changes },
  );
}

export function deleteCategory(id: number): Promise<Category> {
  return categoryMutation(
    "deleteCategory",
    `mutation DeleteCategory($id: Int!) { deleteCategory(id: $id) { ${CATEGORY_FIELDS} } }`,
    { id },
  );
}
