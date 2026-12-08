import { graphqlRequest } from "../graphql";
import type { Category, Task, TaskTemplate } from "../types";
import { CATEGORY_FIELDS, parseCategory } from "./categories";
import { asList } from "./parse";
import { parseTask, TASK_FIELDS } from "./tasks";
import { parseTemplate, TEMPLATE_FIELDS } from "./templates";

/** Everything the app shows, loaded in one request when it starts. */
export interface Workspace {
  readonly tasks: Task[];
  readonly categories: Category[];
  readonly templates: TaskTemplate[];
}

const WORKSPACE_QUERY = `query Workspace {
  tasks { ${TASK_FIELDS} }
  categories { ${CATEGORY_FIELDS} }
  taskTemplates { ${TEMPLATE_FIELDS} }
}`;

export async function fetchWorkspace(): Promise<Workspace> {
  const data = await graphqlRequest(WORKSPACE_QUERY);

  return {
    tasks: asList(data.tasks, parseTask),
    categories: asList(data.categories, parseCategory),
    templates: asList(data.taskTemplates, parseTemplate),
  };
}
