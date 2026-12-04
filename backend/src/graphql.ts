/*
 * -------------------------------------------------------
 * THIS FILE WAS AUTOMATICALLY GENERATED (DO NOT MODIFY)
 * -------------------------------------------------------
 */

/* tslint:disable */

export interface CreateTodoInput {
  title: string;
  description?: Nullable<string>;
}

export interface UpdateTodoInput {
  title?: Nullable<string>;
  description?: Nullable<string>;
  completed?: Nullable<boolean>;
}

export interface Todo {
  id: number;
  title: string;
  description?: Nullable<string>;
  completed: boolean;
  createdAt: DateTime;
  updatedAt: DateTime;
}

export interface IQuery {
  todos(): Todo[] | Promise<Todo[]>;
  todo(id: number): Nullable<Todo> | Promise<Nullable<Todo>>;
}

export interface IMutation {
  createTodo(input: CreateTodoInput): Todo | Promise<Todo>;
  updateTodo(id: number, input: UpdateTodoInput): Todo | Promise<Todo>;
  deleteTodo(id: number): Todo | Promise<Todo>;
}

export type DateTime = Date;
type Nullable<T> = T | null;
