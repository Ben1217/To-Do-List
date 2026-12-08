"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type Dispatch,
  type ReactNode,
} from "react";
import { useToast, type ToastInput } from "@/components/ui/Toasts";
import * as categoriesApi from "@/lib/api/categories";
import * as tasksApi from "@/lib/api/tasks";
import * as templatesApi from "@/lib/api/templates";
import { fetchWorkspace } from "@/lib/api/workspace";
import { attempt, errorMessage, type Outcome } from "@/lib/errors";
import { positionsFor, positionsOf, type Positions } from "@/lib/reorder";
import type {
  Category,
  CategoryChanges,
  NewCategory,
  NewTask,
  NewTemplate,
  Subtask,
  Task,
  TaskChanges,
  TaskStatus,
  TaskTemplate,
} from "@/lib/types";
import {
  INITIAL_WORKSPACE,
  workspaceReducer,
  type WorkspaceAction,
  type WorkspaceState,
} from "./workspace-reducer";

/**
 * Everything the interface can change. Quick actions (complete, delete,
 * reorder, ticking a step) update the screen at once and roll back with an
 * error message if the API refuses; form actions return an Outcome for the
 * form to show.
 */
export interface WorkspaceActions {
  reload(): Promise<void>;
  addTask(input: NewTask): Promise<Outcome<Task>>;
  saveTask(id: number, changes: TaskChanges): Promise<Outcome<Task>>;
  toggleTask(task: Task): Promise<void>;
  deleteTask(task: Task): Promise<void>;
  reorderTasks(
    tasks: readonly Task[],
    orderedIds: readonly number[],
  ): Promise<void>;
  addSubtask(taskId: number, title: string): Promise<Outcome<Task>>;
  toggleSubtask(task: Task, subtask: Subtask): Promise<void>;
  renameSubtask(subtaskId: number, title: string): Promise<Outcome<Task>>;
  deleteSubtask(task: Task, subtask: Subtask): Promise<void>;
  addCategory(input: NewCategory): Promise<Outcome<Category>>;
  saveCategory(
    id: number,
    changes: CategoryChanges,
  ): Promise<Outcome<Category>>;
  deleteCategory(category: Category): Promise<Outcome<Category>>;
  addTemplate(input: NewTemplate): Promise<Outcome<TaskTemplate>>;
  deleteTemplate(template: TaskTemplate): Promise<Outcome<TaskTemplate>>;
}

interface Tools {
  readonly dispatch: Dispatch<WorkspaceAction>;
  readonly toast: (toast: ToastInput) => void;
}

const quoted = (text: string): string => `“${text}”`;

function toolsFor({ dispatch, toast }: Tools) {
  return {
    saved: (task: Task) => dispatch({ type: "taskSaved", task }),
    failed: (error: unknown) =>
      toast({ message: errorMessage(error), tone: "error" }),
  };
}

function createStatusActions(tools: Tools) {
  const { toast } = tools;
  const { saved, failed } = toolsFor(tools);

  async function setStatus(task: Task, status: TaskStatus): Promise<void> {
    const completedAt = status === "COMPLETED" ? new Date().toISOString() : null;
    saved({ ...task, status, completedAt });
    try {
      saved(await tasksApi.updateTask(task.id, { status }));
    } catch (error) {
      saved(task);
      failed(error);
    }
  }

  async function toggleTask(task: Task): Promise<void> {
    const completing = task.status !== "COMPLETED";
    saved({
      ...task,
      status: completing ? "COMPLETED" : "PENDING",
      completedAt: completing ? new Date().toISOString() : null,
    });
    try {
      const result = await tasksApi.toggleTask(task.id);
      saved(result);
      toast({
        message: completing
          ? `Completed ${quoted(task.title)}`
          : `Marked ${quoted(task.title)} as not done`,
        undo: () => void setStatus(result, task.status),
      });
    } catch (error) {
      saved(task);
      failed(error);
    }
  }

  return { toggleTask };
}

function createTaskActions(tools: Tools) {
  const { dispatch, toast } = tools;
  const { saved, failed } = toolsFor(tools);
  const orderSaver = createOrderSaver(dispatch, failed);

  async function restore(task: Task): Promise<void> {
    try {
      saved(await tasksApi.restoreTask(task.id));
      toast({ message: `Restored ${quoted(task.title)}` });
    } catch (error) {
      failed(error);
    }
  }

  return {
    async addTask(input: NewTask) {
      const outcome = await attempt(() => tasksApi.createTask(input));
      if (outcome.ok) {
        saved(outcome.value);
        toast({ message: `Added ${quoted(outcome.value.title)}` });
      }
      return outcome;
    },
    async saveTask(id: number, changes: TaskChanges) {
      const outcome = await attempt(() => tasksApi.updateTask(id, changes));
      if (outcome.ok) {
        saved(outcome.value);
        toast({ message: "Changes saved" });
      }
      return outcome;
    },
    async deleteTask(task: Task) {
      dispatch({ type: "taskRemoved", id: task.id });
      orderSaver.forget(task.id);
      try {
        await tasksApi.deleteTask(task.id);
        toast({
          message: `Deleted ${quoted(task.title)}`,
          undo: () => void restore(task),
        });
      } catch (error) {
        saved(task);
        failed(error);
      }
    },
    reorderTasks: orderSaver.reorderTasks,
  };
}

/**
 * Saves the user's own order of tasks, one request at a time. Each request
 * sends the whole order, so while one is on its way only the newest order
 * has to wait for it; the ones in between are skipped. Sending two at once
 * could let the older order reach the API last and win.
 *
 * Only the tasks' positions change on screen, so a task added, changed or
 * deleted while an order is being saved stays as the user left it.
 */
function createOrderSaver(
  dispatch: Dispatch<WorkspaceAction>,
  failed: (error: unknown) => void,
) {
  let saving: Promise<void> | null = null;
  let waiting: readonly number[] | null = null;

  const show = (positions: Positions): void =>
    dispatch({ type: "positionsChanged", positions });

  /** Sends `first`, then whatever order is waiting, until none is. */
  async function saveInTurn(
    first: readonly number[],
    before: Positions,
  ): Promise<void> {
    let confirmed = before;
    let next: readonly number[] | null = first;
    try {
      while (next !== null) {
        confirmed = positionsOf(await tasksApi.reorderTasks(next));
        next = waiting;
        waiting = null;
      }
      show(confirmed);
    } catch (error) {
      waiting = null;
      show(confirmed);
      failed(error);
    } finally {
      saving = null;
    }
  }

  return {
    reorderTasks(
      tasks: readonly Task[],
      orderedIds: readonly number[],
    ): Promise<void> {
      show(positionsFor(orderedIds));
      if (saving !== null) {
        waiting = orderedIds;
        return saving;
      }
      saving = saveInTurn(orderedIds, positionsOf(tasks));
      return saving;
    },
    /** Leaves a deleted task out of the order still waiting to be sent, which the API would refuse. */
    forget(id: number): void {
      const rest = waiting?.filter((waitingId) => waitingId !== id) ?? [];
      waiting = rest.length > 0 ? rest : null;
    },
  };
}

function createSubtaskActions(tools: Tools) {
  const { saved, failed } = toolsFor(tools);

  /** Shows a change to a task's steps at once, and undoes it if the API refuses. */
  async function optimistic(
    task: Task,
    subtasks: readonly Subtask[],
    request: () => Promise<Task>,
  ): Promise<void> {
    saved({ ...task, subtasks });
    try {
      saved(await request());
    } catch (error) {
      saved(task);
      failed(error);
    }
  }

  return {
    async addSubtask(taskId: number, title: string) {
      const outcome = await attempt(() => tasksApi.addSubtask(taskId, title));
      if (outcome.ok) {
        saved(outcome.value);
      }
      return outcome;
    },
    toggleSubtask: (task: Task, subtask: Subtask) =>
      optimistic(
        task,
        task.subtasks.map((step) =>
          step.id === subtask.id ? { ...step, completed: !step.completed } : step,
        ),
        () =>
          tasksApi.updateSubtask(subtask.id, { completed: !subtask.completed }),
      ),
    async renameSubtask(subtaskId: number, title: string) {
      const outcome = await attempt(() =>
        tasksApi.updateSubtask(subtaskId, { title }),
      );
      if (outcome.ok) {
        saved(outcome.value);
      }
      return outcome;
    },
    deleteSubtask: (task: Task, subtask: Subtask) =>
      optimistic(
        task,
        task.subtasks.filter((step) => step.id !== subtask.id),
        () => tasksApi.deleteSubtask(subtask.id),
      ),
  };
}

function createCategoryActions({ dispatch, toast }: Tools) {
  return {
    async addCategory(input: NewCategory) {
      const outcome = await attempt(() => categoriesApi.createCategory(input));
      if (outcome.ok) {
        dispatch({ type: "categorySaved", category: outcome.value });
        toast({ message: `Added category ${quoted(outcome.value.name)}` });
      }
      return outcome;
    },
    async saveCategory(id: number, changes: CategoryChanges) {
      const outcome = await attempt(() =>
        categoriesApi.updateCategory(id, changes),
      );
      if (outcome.ok) {
        dispatch({ type: "categorySaved", category: outcome.value });
        toast({ message: "Category saved" });
      }
      return outcome;
    },
    async deleteCategory(category: Category) {
      const outcome = await attempt(() =>
        categoriesApi.deleteCategory(category.id),
      );
      if (outcome.ok) {
        dispatch({ type: "categoryRemoved", id: category.id });
        toast({ message: `Deleted category ${quoted(category.name)}` });
      }
      return outcome;
    },
  };
}

function createTemplateActions({ dispatch, toast }: Tools) {
  return {
    async addTemplate(input: NewTemplate) {
      const outcome = await attempt(() => templatesApi.createTemplate(input));
      if (outcome.ok) {
        dispatch({ type: "templateSaved", template: outcome.value });
        toast({ message: `Saved template ${quoted(outcome.value.name)}` });
      }
      return outcome;
    },
    async deleteTemplate(template: TaskTemplate) {
      const outcome = await attempt(() =>
        templatesApi.deleteTemplate(template.id),
      );
      if (outcome.ok) {
        dispatch({ type: "templateRemoved", id: template.id });
        toast({ message: `Deleted template ${quoted(template.name)}` });
      }
      return outcome;
    },
  };
}

async function loadInto(dispatch: Dispatch<WorkspaceAction>): Promise<void> {
  const outcome = await attempt(fetchWorkspace);
  dispatch(
    outcome.ok
      ? { type: "loaded", workspace: outcome.value }
      : { type: "failed", message: outcome.message },
  );
}

function createActions(tools: Tools): WorkspaceActions {
  return {
    async reload() {
      tools.dispatch({ type: "loading" });
      await loadInto(tools.dispatch);
    },
    ...createStatusActions(tools),
    ...createTaskActions(tools),
    ...createSubtaskActions(tools),
    ...createCategoryActions(tools),
    ...createTemplateActions(tools),
  };
}

const StateContext = createContext<WorkspaceState | null>(null);
const ActionsContext = createContext<WorkspaceActions | null>(null);

/** Loads the tasks, categories and templates once, and shares them with every page. */
export function WorkspaceProvider({ children }: { readonly children: ReactNode }) {
  const [state, dispatch] = useReducer(workspaceReducer, INITIAL_WORKSPACE);
  const toast = useToast();
  const actions = useMemo(
    () => createActions({ dispatch, toast }),
    [toast],
  );

  useEffect(() => {
    let active = true;
    const guarded: Dispatch<WorkspaceAction> = (action) => {
      if (active) {
        dispatch(action);
      }
    };
    void loadInto(guarded);
    return () => {
      active = false;
    };
  }, []);

  return (
    <StateContext value={state}>
      <ActionsContext value={actions}>{children}</ActionsContext>
    </StateContext>
  );
}

export function useWorkspace(): WorkspaceState {
  const state = useContext(StateContext);
  if (state === null) {
    throw new Error("useWorkspace must be used inside <WorkspaceProvider>.");
  }
  return state;
}

export function useWorkspaceActions(): WorkspaceActions {
  const actions = useContext(ActionsContext);
  if (actions === null) {
    throw new Error(
      "useWorkspaceActions must be used inside <WorkspaceProvider>.",
    );
  }
  return actions;
}

/** The categories by id, for showing a task's category name and colour. */
export function useCategoryMap(): ReadonlyMap<number, Category> {
  const { categories } = useWorkspace();
  return useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories],
  );
}
