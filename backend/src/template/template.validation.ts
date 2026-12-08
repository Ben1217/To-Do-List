import { PRIORITIES } from '../common/enums';
import { oneOf, requiredText } from '../common/validation';
import type { CreateTaskTemplateInput, Priority } from '../graphql';
import {
  subtaskTitles,
  taskDescription,
  taskTitle,
} from '../task/task.validation';

export const TEMPLATE_NAME_MAX_LENGTH = 60;

/** The fields stored for a new template. A task made from it follows the task rules. */
export interface TemplateCreateData {
  name: string;
  title: string;
  description: string | null;
  priority: Priority;
  categoryId: number | null;
  subtasks: string[];
}

export function validateCreateTemplate(
  input: Readonly<CreateTaskTemplateInput>,
): TemplateCreateData {
  return {
    name: requiredText(input.name, 'Name', TEMPLATE_NAME_MAX_LENGTH),
    title: taskTitle(input.title),
    description: taskDescription(input.description),
    priority: oneOf(input.priority ?? 'MEDIUM', PRIORITIES, 'Priority'),
    categoryId: input.categoryId ?? null,
    subtasks: subtaskTitles(input.subtasks),
  };
}
