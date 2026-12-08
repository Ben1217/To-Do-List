import { act, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toasts";
import * as categoriesApi from "@/lib/api/categories";
import * as tasksApi from "@/lib/api/tasks";
import * as templatesApi from "@/lib/api/templates";
import { fetchWorkspace, type Workspace } from "@/lib/api/workspace";
import { byPosition, sortTasks } from "@/lib/task-views";
import type { NewTask, Task } from "@/lib/types";
import { makeCategory, makeTask, makeTemplate } from "@/test/factories";
import {
  useCategoryMap,
  useWorkspace,
  useWorkspaceActions,
  WorkspaceProvider,
} from "./WorkspaceProvider";

vi.mock("@/lib/api/workspace", () => ({ fetchWorkspace: vi.fn() }));
vi.mock("@/lib/api/tasks", () => ({
  createTask: vi.fn(),
  updateTask: vi.fn(),
  toggleTask: vi.fn(),
  deleteTask: vi.fn(),
  restoreTask: vi.fn(),
  reorderTasks: vi.fn(),
  addSubtask: vi.fn(),
  updateSubtask: vi.fn(),
  deleteSubtask: vi.fn(),
}));
vi.mock("@/lib/api/categories", () => ({
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
}));
vi.mock("@/lib/api/templates", () => ({
  createTemplate: vi.fn(),
  deleteTemplate: vi.fn(),
}));

const tasks = vi.mocked(tasksApi);
const categories = vi.mocked(categoriesApi);
const templates = vi.mocked(templatesApi);

const STEP = { id: 7, title: "Find bag", completed: false };
const TASK = makeTask({ id: 1, title: "Buy milk", subtasks: [STEP] });
const OTHER = makeTask({ id: 2, title: "Call mum", position: 1 });
const WORK = makeCategory({ id: 3, name: "Work" });
const TEMPLATE = makeTemplate({ id: 4 });
const WORKSPACE: Workspace = {
  tasks: [TASK, OTHER],
  categories: [WORK],
  templates: [TEMPLATE],
};
const NEW_TASK: NewTask = {
  title: "New",
  description: null,
  status: "PENDING",
  priority: "MEDIUM",
  dueDate: null,
  categoryId: null,
  subtasks: [],
};

function wrapper({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <WorkspaceProvider>{children}</WorkspaceProvider>
    </ToastProvider>
  );
}

function useBoth() {
  return { state: useWorkspace(), actions: useWorkspaceActions() };
}

async function renderWorkspace() {
  vi.mocked(fetchWorkspace).mockResolvedValue(WORKSPACE);
  const hook = renderHook(useBoth, { wrapper });
  await waitFor(() => expect(hook.result.current.state.status).toBe("ready"));
  return hook;
}

/** A promise the test settles by hand, to look at the screen while a request is open. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const ids = (list: readonly Task[]): number[] => list.map((task) => task.id);

/** The ids in the user's own order, as every list on screen shows them. */
const order = (list: readonly Task[]): number[] => ids(sortTasks(list, byPosition));

/** What the API returns after saving an order: the tasks, numbered in that order. */
const numbered = (orderedIds: readonly number[]): Task[] =>
  orderedIds.flatMap((id, position) =>
    WORKSPACE.tasks
      .filter((task) => task.id === id)
      .map((task) => ({ ...task, position })),
  );

describe("loading", () => {
  it("shows why loading failed, and loads again on request", async () => {
    vi.mocked(fetchWorkspace)
      .mockRejectedValueOnce(new Error("Could not reach the to-do API."))
      .mockResolvedValue(WORKSPACE);
    const { result } = renderHook(useBoth, { wrapper });

    await waitFor(() =>
      expect(result.current.state).toMatchObject({
        status: "error",
        error: "Could not reach the to-do API.",
      }),
    );
    await act(() => result.current.actions.reload());

    expect(result.current.state.status).toBe("ready");
    expect(ids(result.current.state.tasks)).toEqual([1, 2]);
  });
});

describe("completing tasks", () => {
  it("completes a task at once and offers to undo it", async () => {
    const { result } = await renderWorkspace();
    const request = deferred<Task>();
    tasks.toggleTask.mockReturnValue(request.promise);
    tasks.updateTask.mockResolvedValue(TASK);
    let pending!: Promise<void>;

    act(() => {
      pending = result.current.actions.toggleTask(TASK);
    });
    expect(result.current.state.tasks[0].status).toBe("COMPLETED");

    await act(async () => {
      request.resolve({ ...TASK, status: "COMPLETED" });
      await pending;
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Completed “Buy milk”",
    );

    await userEvent.click(screen.getByRole("button", { name: "Undo" }));

    expect(tasks.updateTask).toHaveBeenCalledWith(1, { status: "PENDING" });
    await waitFor(() =>
      expect(result.current.state.tasks[0].status).toBe("PENDING"),
    );
  });

  it("puts the task back and explains when the API refuses", async () => {
    const { result } = await renderWorkspace();
    tasks.toggleTask.mockRejectedValue(new Error("No task has id 1."));

    await act(() => result.current.actions.toggleTask(TASK));

    expect(result.current.state.tasks[0]).toEqual(TASK);
    expect(screen.getByRole("alert")).toHaveTextContent("No task has id 1.");
  });

  it("says a completed task was reopened", async () => {
    const done = { ...TASK, status: "COMPLETED" as const };
    const { result } = await renderWorkspace();
    tasks.toggleTask.mockResolvedValue(TASK);

    await act(() => result.current.actions.toggleTask(done));

    expect(screen.getByRole("status")).toHaveTextContent(
      "Marked “Buy milk” as not done",
    );
  });

  it("restores the completed state when undoing fails", async () => {
    const { result } = await renderWorkspace();
    const done = { ...TASK, status: "COMPLETED" as const };
    tasks.toggleTask.mockResolvedValue(done);
    tasks.updateTask.mockRejectedValue(new Error("Offline"));

    await act(() => result.current.actions.toggleTask(TASK));
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Offline"),
    );
    expect(result.current.state.tasks[0].status).toBe("COMPLETED");
  });
});

describe("deleting and reordering", () => {
  it("deletes a task and brings it back with Undo", async () => {
    const { result } = await renderWorkspace();
    tasks.deleteTask.mockResolvedValue(TASK);
    tasks.restoreTask.mockResolvedValue(TASK);

    await act(() => result.current.actions.deleteTask(TASK));
    expect(ids(result.current.state.tasks)).toEqual([2]);
    expect(screen.getByRole("status")).toHaveTextContent("Deleted “Buy milk”");

    await userEvent.click(screen.getByRole("button", { name: "Undo" }));

    await waitFor(() =>
      expect(ids(result.current.state.tasks)).toEqual([1, 2]),
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Restored “Buy milk”",
    );
  });

  it("keeps the task when deleting or restoring fails", async () => {
    const { result } = await renderWorkspace();
    tasks.deleteTask.mockRejectedValueOnce(new Error("Offline"));

    await act(() => result.current.actions.deleteTask(TASK));
    expect(ids(result.current.state.tasks)).toContain(1);

    tasks.deleteTask.mockResolvedValue(TASK);
    tasks.restoreTask.mockRejectedValue(new Error("Gone"));
    await act(() => result.current.actions.deleteTask(TASK));
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Gone"),
    );
  });

  it("reorders at once, and goes back to the old order when saving fails", async () => {
    const { result } = await renderWorkspace();
    const request = deferred<Task[]>();
    tasks.reorderTasks.mockReturnValue(request.promise);
    let pending!: Promise<void>;

    act(() => {
      pending = result.current.actions.reorderTasks(WORKSPACE.tasks, [2, 1]);
    });
    expect(order(result.current.state.tasks)).toEqual([2, 1]);

    await act(async () => {
      request.reject(new Error("Offline"));
      await pending;
    });
    expect(order(result.current.state.tasks)).toEqual([1, 2]);
  });

  it("keeps the order the API confirms", async () => {
    const { result } = await renderWorkspace();
    tasks.reorderTasks.mockResolvedValue(numbered([2, 1]));

    await act(() => result.current.actions.reorderTasks(WORKSPACE.tasks, [2, 1]));

    expect(order(result.current.state.tasks)).toEqual([2, 1]);
    expect(tasks.reorderTasks).toHaveBeenCalledWith([2, 1]);
  });

  it("keeps a saved order when a change started before it fails", async () => {
    const { result } = await renderWorkspace();
    const toggle = deferred<Task>();
    tasks.toggleTask.mockReturnValue(toggle.promise);
    tasks.reorderTasks.mockResolvedValue(numbered([2, 1]));
    let toggling!: Promise<void>;

    act(() => {
      toggling = result.current.actions.toggleTask(TASK);
    });
    await act(() =>
      result.current.actions.reorderTasks(result.current.state.tasks, [2, 1]),
    );
    await act(async () => {
      toggle.reject(new Error("Offline"));
      await toggling;
    });

    const task = result.current.state.tasks.find((each) => each.id === 1);
    expect(task).toMatchObject({ status: "PENDING", position: 1 });
    expect(order(result.current.state.tasks)).toEqual([2, 1]);
  });

  describe("while an order is being saved", () => {
    async function startMoving() {
      const hook = await renderWorkspace();
      const request = deferred<Task[]>();
      tasks.reorderTasks.mockReturnValue(request.promise);
      let saving!: Promise<void>;
      act(() => {
        saving = hook.result.current.actions.reorderTasks(WORKSPACE.tasks, [2, 1]);
      });
      return { ...hook, request, saving: () => saving };
    }

    it("keeps a task the user deleted meanwhile deleted", async () => {
      const { result, request, saving } = await startMoving();
      tasks.deleteTask.mockResolvedValue(TASK);

      await act(() => result.current.actions.deleteTask(TASK));
      await act(async () => {
        request.resolve(numbered([2, 1]));
        await saving();
      });

      expect(ids(result.current.state.tasks)).toEqual([2]);
    });

    it("keeps a task added meanwhile, even when saving the order fails", async () => {
      const { result, request, saving } = await startMoving();
      tasks.createTask.mockResolvedValue(makeTask({ id: 5, position: -1 }));

      await act(() => result.current.actions.addTask(NEW_TASK));
      await act(async () => {
        request.reject(new Error("Offline"));
        await saving();
      });

      expect(order(result.current.state.tasks)).toEqual([5, 1, 2]);
    });

    it("keeps a change the user made to a task meanwhile", async () => {
      const { result, request, saving } = await startMoving();
      tasks.toggleTask.mockResolvedValue({ ...OTHER, status: "COMPLETED" });

      await act(() => result.current.actions.toggleTask(OTHER));
      await act(async () => {
        request.resolve(numbered([2, 1]));
        await saving();
      });

      expect(order(result.current.state.tasks)).toEqual([2, 1]);
      expect(result.current.state.tasks.find((task) => task.id === 2)?.status).toBe(
        "COMPLETED",
      );
    });
  });

  describe("when the user moves again before the first save finishes", () => {
    /**
     * Moves through the given orders without waiting for the API. Two tasks
     * only have two orders, so the moves alternate [2, 1] and [1, 2].
     */
    async function moveQuickly(orders: readonly number[][]) {
      const hook = await renderWorkspace();
      const requests = orders.map(() => deferred<Task[]>());
      for (const request of requests) {
        tasks.reorderTasks.mockReturnValueOnce(request.promise);
      }
      let done!: Promise<void>;

      for (const order of orders) {
        act(() => {
          done = hook.result.current.actions.reorderTasks(
            hook.result.current.state.tasks,
            order,
          );
        });
      }

      return { ...hook, requests, done };
    }

    it("saves one order at a time, so an older order can never reach the API last", async () => {
      const { result, requests, done } = await moveQuickly([[2, 1], [1, 2]]);
      expect(order(result.current.state.tasks)).toEqual([1, 2]);
      expect(tasks.reorderTasks).toHaveBeenCalledTimes(1);
      expect(tasks.reorderTasks).toHaveBeenLastCalledWith([2, 1]);

      await act(async () => requests[0].resolve(numbered([2, 1])));
      await waitFor(() => expect(tasks.reorderTasks).toHaveBeenCalledTimes(2));
      expect(tasks.reorderTasks).toHaveBeenLastCalledWith([1, 2]);
      expect(order(result.current.state.tasks)).toEqual([1, 2]);

      await act(async () => {
        requests[1].resolve(numbered([1, 2]));
        await done;
      });
      expect(order(result.current.state.tasks)).toEqual([1, 2]);
    });

    it("sends only the newest of the orders that waited", async () => {
      const { result, requests, done } = await moveQuickly([[2, 1], [1, 2], [2, 1]]);

      await act(async () => requests[0].resolve(numbered([2, 1])));
      await waitFor(() => expect(tasks.reorderTasks).toHaveBeenCalledTimes(2));
      expect(tasks.reorderTasks).toHaveBeenLastCalledWith([2, 1]);

      await act(async () => {
        requests[1].resolve(numbered([2, 1]));
        await done;
      });
      expect(tasks.reorderTasks).toHaveBeenCalledTimes(2);
      expect(order(result.current.state.tasks)).toEqual([2, 1]);
    });

    it("goes back to the last order the API saved when a later save fails", async () => {
      const { result, requests, done } = await moveQuickly([[2, 1], [1, 2]]);

      await act(async () => requests[0].resolve(numbered([2, 1])));
      await waitFor(() => expect(tasks.reorderTasks).toHaveBeenCalledTimes(2));
      await act(async () => {
        requests[1].reject(new Error("Offline"));
        await done;
      });

      expect(order(result.current.state.tasks)).toEqual([2, 1]);
      expect(screen.getByRole("alert")).toHaveTextContent("Offline");
    });

    it("stops and keeps the saved order when the first save fails", async () => {
      const { result, requests, done } = await moveQuickly([[2, 1], [1, 2]]);

      await act(async () => {
        requests[0].reject(new Error("Offline"));
        await done;
      });

      expect(tasks.reorderTasks).toHaveBeenCalledTimes(1);
      expect(order(result.current.state.tasks)).toEqual([1, 2]);
      expect(screen.getByRole("alert")).toHaveTextContent("Offline");
    });

    it("leaves a task deleted meanwhile out of the order that waited", async () => {
      const { result, requests, done } = await moveQuickly([[2, 1], [1, 2]]);
      tasks.deleteTask.mockResolvedValue(TASK);

      await act(() => result.current.actions.deleteTask(TASK));
      await act(async () => requests[0].resolve(numbered([2, 1])));
      await waitFor(() => expect(tasks.reorderTasks).toHaveBeenCalledTimes(2));
      expect(tasks.reorderTasks).toHaveBeenLastCalledWith([2]);

      await act(async () => {
        requests[1].resolve(numbered([2]));
        await done;
      });
      expect(ids(result.current.state.tasks)).toEqual([2]);
      expect(screen.getByRole("alert")).toBeEmptyDOMElement();
    });
  });
});

describe("forms", () => {
  it("adds a task, or reports why it could not", async () => {
    const { result } = await renderWorkspace();
    tasks.createTask
      .mockResolvedValueOnce(makeTask({ id: 5, title: "New" }))
      .mockRejectedValueOnce(new Error("Title must not be empty."));

    const added = await act(() => result.current.actions.addTask(NEW_TASK));
    const refused = await act(() => result.current.actions.addTask(NEW_TASK));

    expect(added.ok).toBe(true);
    expect(ids(result.current.state.tasks)).toEqual([5, 1, 2]);
    expect(screen.getByRole("status")).toHaveTextContent("Added “New”");
    expect(refused).toEqual({ ok: false, message: "Title must not be empty." });
  });

  it("saves changes to a task", async () => {
    const { result } = await renderWorkspace();
    tasks.updateTask.mockResolvedValue({ ...TASK, title: "Buy oat milk" });

    await act(() =>
      result.current.actions.saveTask(1, { title: "Buy oat milk" }),
    );

    expect(result.current.state.tasks[0].title).toBe("Buy oat milk");
    expect(screen.getByRole("status")).toHaveTextContent("Changes saved");
  });
});

describe("steps", () => {
  it("adds and renames steps", async () => {
    const { result } = await renderWorkspace();
    const renamed = { ...TASK, subtasks: [{ ...STEP, title: "Find a bag" }] };
    tasks.addSubtask.mockResolvedValue(TASK);
    tasks.updateSubtask.mockResolvedValue(renamed);

    await act(() => result.current.actions.addSubtask(1, "Find bag"));
    const outcome = await act(() =>
      result.current.actions.renameSubtask(7, "Find a bag"),
    );

    expect(tasks.addSubtask).toHaveBeenCalledWith(1, "Find bag");
    expect(outcome).toEqual({ ok: true, value: renamed });
    expect(result.current.state.tasks[0].subtasks[0].title).toBe("Find a bag");
  });

  it("ticks a step at once and unticks it when the API refuses", async () => {
    const { result } = await renderWorkspace();
    const request = deferred<Task>();
    tasks.updateSubtask.mockReturnValue(request.promise);
    let pending!: Promise<void>;

    act(() => {
      pending = result.current.actions.toggleSubtask(TASK, STEP);
    });
    expect(result.current.state.tasks[0].subtasks[0].completed).toBe(true);

    await act(async () => {
      request.reject(new Error("Offline"));
      await pending;
    });
    expect(result.current.state.tasks[0].subtasks[0].completed).toBe(false);
    expect(tasks.updateSubtask).toHaveBeenCalledWith(7, { completed: true });
  });

  it("removes a step", async () => {
    const { result } = await renderWorkspace();
    tasks.deleteSubtask.mockResolvedValue({ ...TASK, subtasks: [] });

    await act(() => result.current.actions.deleteSubtask(TASK, STEP));

    expect(result.current.state.tasks[0].subtasks).toEqual([]);
  });
});

describe("categories and templates", () => {
  it("adds, saves and deletes categories", async () => {
    const { result } = await renderWorkspace();
    const home = makeCategory({ id: 8, name: "Home" });
    categories.createCategory.mockResolvedValue(home);
    categories.updateCategory.mockResolvedValue({ ...home, color: "RED" });
    categories.deleteCategory.mockResolvedValue(WORK);

    await act(() =>
      result.current.actions.addCategory({ name: "Home", color: "BLUE" }),
    );
    await act(() => result.current.actions.saveCategory(8, { color: "RED" }));
    await act(() => result.current.actions.deleteCategory(WORK));

    expect(result.current.state.categories).toEqual([
      { ...home, color: "RED" },
    ]);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Deleted category “Work”",
    );
  });

  it("saves and deletes templates", async () => {
    const { result } = await renderWorkspace();
    const agenda = makeTemplate({ id: 9, name: "Agenda" });
    templates.createTemplate.mockResolvedValue(agenda);
    templates.deleteTemplate.mockResolvedValue(TEMPLATE);

    await act(() =>
      result.current.actions.addTemplate({
        name: "Agenda",
        title: "Plan",
        description: null,
        priority: "LOW",
        categoryId: null,
        subtasks: [],
      }),
    );
    await act(() => result.current.actions.deleteTemplate(TEMPLATE));

    expect(result.current.state.templates).toEqual([agenda]);
  });

  it("finds categories by id", async () => {
    vi.mocked(fetchWorkspace).mockResolvedValue(WORKSPACE);
    const { result } = renderHook(
      () => ({ map: useCategoryMap(), state: useWorkspace() }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.state.status).toBe("ready"));

    expect(result.current.map.get(3)?.name).toBe("Work");
  });
});
