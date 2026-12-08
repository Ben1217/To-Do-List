/*
 * -------------------------------------------------------
 * THIS FILE WAS AUTOMATICALLY GENERATED (DO NOT MODIFY)
 * -------------------------------------------------------
 */

/* tslint:disable */
/* eslint-disable */
export type CategoryColor =
  'GRAY' | 'RED' | 'ORANGE' | 'GREEN' | 'TEAL' | 'BLUE' | 'PURPLE' | 'PINK';
export type TaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface CreateCategoryInput {
  name: string;
  color?: Nullable<CategoryColor>;
}

export interface UpdateCategoryInput {
  name?: Nullable<string>;
  color?: Nullable<CategoryColor>;
}

export interface CreateTaskInput {
  title: string;
  description?: Nullable<string>;
  status?: Nullable<TaskStatus>;
  priority?: Nullable<Priority>;
  dueDate?: Nullable<LocalDate>;
  categoryId?: Nullable<number>;
  subtasks?: Nullable<string[]>;
}

export interface UpdateTaskInput {
  title?: Nullable<string>;
  description?: Nullable<string>;
  status?: Nullable<TaskStatus>;
  priority?: Nullable<Priority>;
  dueDate?: Nullable<LocalDate>;
  categoryId?: Nullable<number>;
}

export interface UpdateSubtaskInput {
  title?: Nullable<string>;
  completed?: Nullable<boolean>;
}

export interface CreateTaskTemplateInput {
  name: string;
  title: string;
  description?: Nullable<string>;
  priority?: Nullable<Priority>;
  categoryId?: Nullable<number>;
  subtasks?: Nullable<string[]>;
}

export interface Category {
  id: number;
  name: string;
  color: CategoryColor;
  createdAt: DateTime;
  updatedAt: DateTime;
}

export interface IQuery {
  categories(): Category[] | Promise<Category[]>;
  tasks(): Task[] | Promise<Task[]>;
  task(id: number): Nullable<Task> | Promise<Nullable<Task>>;
  taskTemplates(): TaskTemplate[] | Promise<TaskTemplate[]>;
}

export interface IMutation {
  createCategory(input: CreateCategoryInput): Category | Promise<Category>;
  updateCategory(
    id: number,
    input: UpdateCategoryInput,
  ): Category | Promise<Category>;
  deleteCategory(id: number): Category | Promise<Category>;
  createTask(input: CreateTaskInput): Task | Promise<Task>;
  updateTask(id: number, input: UpdateTaskInput): Task | Promise<Task>;
  toggleTask(id: number): Task | Promise<Task>;
  deleteTask(id: number): Task | Promise<Task>;
  restoreTask(id: number): Task | Promise<Task>;
  reorderTasks(ids: number[]): Task[] | Promise<Task[]>;
  addSubtask(taskId: number, title: string): Task | Promise<Task>;
  updateSubtask(id: number, input: UpdateSubtaskInput): Task | Promise<Task>;
  deleteSubtask(id: number): Task | Promise<Task>;
  createTaskTemplate(
    input: CreateTaskTemplateInput,
  ): TaskTemplate | Promise<TaskTemplate>;
  deleteTaskTemplate(id: number): TaskTemplate | Promise<TaskTemplate>;
}

export interface Subtask {
  id: number;
  title: string;
  completed: boolean;
}

export interface Task {
  id: number;
  title: string;
  description?: Nullable<string>;
  status: TaskStatus;
  priority: Priority;
  dueDate?: Nullable<LocalDate>;
  categoryId?: Nullable<number>;
  category?: Nullable<Category>;
  subtasks: Subtask[];
  position: number;
  completedAt?: Nullable<DateTime>;
  createdAt: DateTime;
  updatedAt: DateTime;
}

export interface TaskTemplate {
  id: number;
  name: string;
  title: string;
  description?: Nullable<string>;
  priority: Priority;
  categoryId?: Nullable<number>;
  subtasks: string[];
  createdAt: DateTime;
}

export type DateTime = Date;
export type LocalDate = string;
type Nullable<T> = T | null;
