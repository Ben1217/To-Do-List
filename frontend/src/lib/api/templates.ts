import { graphqlRequest } from "../graphql";
import { PRIORITIES, type NewTemplate, type TaskTemplate } from "../types";
import {
  asList,
  asRecord,
  check,
  isNumber,
  isString,
  nullable,
  oneOf,
  read,
} from "./parse";

export const TEMPLATE_FIELDS =
  "id name title description priority categoryId subtasks";

export function parseTemplate(value: unknown): TaskTemplate {
  const source = asRecord(value);

  return {
    id: read(source, "id", isNumber),
    name: read(source, "name", isString),
    title: read(source, "title", isString),
    description: read(source, "description", nullable(isString)),
    priority: read(source, "priority", oneOf(PRIORITIES)),
    categoryId: read(source, "categoryId", nullable(isNumber)),
    subtasks: asList(source.subtasks, (item) => check(item, isString)),
  };
}

export async function createTemplate(
  input: NewTemplate,
): Promise<TaskTemplate> {
  const data = await graphqlRequest(
    `mutation CreateTaskTemplate($input: CreateTaskTemplateInput!) { createTaskTemplate(input: $input) { ${TEMPLATE_FIELDS} } }`,
    { input },
  );

  return parseTemplate(data.createTaskTemplate);
}

export async function deleteTemplate(id: number): Promise<TaskTemplate> {
  const data = await graphqlRequest(
    `mutation DeleteTaskTemplate($id: Int!) { deleteTaskTemplate(id: $id) { ${TEMPLATE_FIELDS} } }`,
    { id },
  );

  return parseTemplate(data.deleteTaskTemplate);
}
