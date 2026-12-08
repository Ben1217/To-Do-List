import { graphqlRequest } from "../graphql";
import {
  PRIORITIES,
  TASK_STATUSES,
  type NewTask,
  type Subtask,
  type Task,
  type TaskChanges,
} from "../types";
import {
  asList,
  asRecord,
  isBoolean,
  isNumber,
  isString,
  nullable,
  oneOf,
  read,
} from "./parse";

export const TASK_FIELDS = `id title description status priority dueDate categoryId
  position completedAt createdAt updatedAt subtasks { id title completed }`;

function parseSubtask(value: unknown): Subtask {
  const source = asRecord(value);

  return {
    id: read(source, "id", isNumber),
    title: read(source, "title", isString),
    completed: read(source, "completed", isBoolean),
  };
}

export function parseTask(value: unknown): Task {
  const source = asRecord(value);

  return {
    id: read(source, "id", isNumber),
    title: read(source, "title", isString),
    description: read(source, "description", nullable(isString)),
    status: read(source, "status", oneOf(TASK_STATUSES)),
    priority: read(source, "priority", oneOf(PRIORITIES)),
    dueDate: read(source, "dueDate", nullable(isString)),
    categoryId: read(source, "categoryId", nullable(isNumber)),
    subtasks: asList(source.subtasks, parseSubtask),
    position: read(source, "position", isNumber),
    completedAt: read(source, "completedAt", nullable(isString)),
    createdAt: read(source, "createdAt", isString),
    updatedAt: read(source, "updatedAt", isString),
  };
}

/** Sends a mutation that returns one task, and parses that task. */
async function taskMutation(
  field: string,
  query: string,
  variables: Record<string, unknown>,
): Promise<Task> {
  const data = await graphqlRequest(query, variables);

  return parseTask(data[field]);
}

export function createTask(input: NewTask): Promise<Task> {
  return taskMutation(
    "createTask",
    `mutation CreateTask($input: CreateTaskInput!) { createTask(input: $input) { ${TASK_FIELDS} } }`,
    { input },
  );
}

export function updateTask(id: number, changes: TaskChanges): Promise<Task> {
  return taskMutation(
    "updateTask",
    `mutation UpdateTask($id: Int!, $input: UpdateTaskInput!) { updateTask(id: $id, input: $input) { ${TASK_FIELDS} } }`,
    { id, input: changes },
  );
}

export function toggleTask(id: number): Promise<Task> {
  return taskMutation(
    "toggleTask",
    `mutation ToggleTask($id: Int!) { toggleTask(id: $id) { ${TASK_FIELDS} } }`,
    { id },
  );
}

export function deleteTask(id: number): Promise<Task> {
  return taskMutation(
    "deleteTask",
    `mutation DeleteTask($id: Int!) { deleteTask(id: $id) { ${TASK_FIELDS} } }`,
    { id },
  );
}

export function restoreTask(id: number): Promise<Task> {
  return taskMutation(
    "restoreTask",
    `mutation RestoreTask($id: Int!) { restoreTask(id: $id) { ${TASK_FIELDS} } }`,
    { id },
  );
}

/** Saves the user's own order and returns every task in that order. */
export async function reorderTasks(ids: readonly number[]): Promise<Task[]> {
  const data = await graphqlRequest(
    `mutation ReorderTasks($ids: [Int!]!) { reorderTasks(ids: $ids) { ${TASK_FIELDS} } }`,
    { ids },
  );

  return asList(data.reorderTasks, parseTask);
}

export function addSubtask(taskId: number, title: string): Promise<Task> {
  return taskMutation(
    "addSubtask",
    `mutation AddSubtask($taskId: Int!, $title: String!) { addSubtask(taskId: $taskId, title: $title) { ${TASK_FIELDS} } }`,
    { taskId, title },
  );
}

export function updateSubtask(
  id: number,
  changes: { title?: string; completed?: boolean },
): Promise<Task> {
  return taskMutation(
    "updateSubtask",
    `mutation UpdateSubtask($id: Int!, $input: UpdateSubtaskInput!) { updateSubtask(id: $id, input: $input) { ${TASK_FIELDS} } }`,
    { id, input: changes },
  );
}

export function deleteSubtask(id: number): Promise<Task> {
  return taskMutation(
    "deleteSubtask",
    `mutation DeleteSubtask($id: Int!) { deleteSubtask(id: $id) { ${TASK_FIELDS} } }`,
    { id },
  );
}
