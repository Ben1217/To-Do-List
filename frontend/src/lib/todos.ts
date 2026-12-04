import { graphqlRequest } from "./graphql";

/** A to-do as the API returns it. Dates are ISO-8601 strings. */
export interface Todo {
  id: number;
  title: string;
  description: string | null;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

/** The fields of a new to-do. */
export interface NewTodo {
  title: string;
  description: string | null;
}

/** The fields an update changes. A missing key leaves that field as it is. */
export interface TodoChanges {
  title?: string;
  description?: string | null;
  completed?: boolean;
}

const TODO_FIELDS = "id title description completed createdAt updatedAt";

const TODOS_QUERY = `query Todos {
  todos { ${TODO_FIELDS} }
}`;

const CREATE_TODO_MUTATION = `mutation CreateTodo($input: CreateTodoInput!) {
  createTodo(input: $input) { ${TODO_FIELDS} }
}`;

const UPDATE_TODO_MUTATION = `mutation UpdateTodo($id: Int!, $input: UpdateTodoInput!) {
  updateTodo(id: $id, input: $input) { ${TODO_FIELDS} }
}`;

const DELETE_TODO_MUTATION = `mutation DeleteTodo($id: Int!) {
  deleteTodo(id: $id) { ${TODO_FIELDS} }
}`;

const UNEXPECTED_SHAPE = "The to-do API sent a to-do in an unexpected shape.";

function isTodo(value: unknown): value is Todo {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const todo = value as Record<string, unknown>;

  return (
    typeof todo.id === "number" &&
    typeof todo.title === "string" &&
    (todo.description === null || typeof todo.description === "string") &&
    typeof todo.completed === "boolean" &&
    typeof todo.createdAt === "string" &&
    typeof todo.updatedAt === "string"
  );
}

/** Checks one to-do from the API, so a changed schema fails loudly, not in the UI. */
function toTodo(value: unknown): Todo {
  if (!isTodo(value)) {
    throw new Error(UNEXPECTED_SHAPE);
  }

  return value;
}

/** Every to-do, newest first. */
export async function fetchTodos(): Promise<Todo[]> {
  const data = await graphqlRequest(TODOS_QUERY);

  if (!Array.isArray(data.todos)) {
    throw new Error(UNEXPECTED_SHAPE);
  }

  return data.todos.map(toTodo);
}

/** Stores a new to-do and returns it as saved. */
export async function createTodo(input: NewTodo): Promise<Todo> {
  const data = await graphqlRequest(CREATE_TODO_MUTATION, { input });

  return toTodo(data.createTodo);
}

/** Changes the given fields of a to-do and returns it as saved. */
export async function updateTodo(
  id: number,
  changes: TodoChanges,
): Promise<Todo> {
  const data = await graphqlRequest(UPDATE_TODO_MUTATION, {
    id,
    input: changes,
  });

  return toTodo(data.updateTodo);
}

/** Deletes a to-do and returns it as it was. */
export async function deleteTodo(id: number): Promise<Todo> {
  const data = await graphqlRequest(DELETE_TODO_MUTATION, { id });

  return toTodo(data.deleteTodo);
}
