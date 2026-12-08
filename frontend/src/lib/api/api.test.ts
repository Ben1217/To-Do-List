import { describe, expect, it, vi } from "vitest";
import type { NewTask, Task } from "../types";
import { createCategory, deleteCategory, updateCategory } from "./categories";
import { UNEXPECTED_SHAPE } from "./parse";
import {
  addSubtask,
  createTask,
  deleteSubtask,
  deleteTask,
  parseTask,
  reorderTasks,
  restoreTask,
  toggleTask,
  updateSubtask,
  updateTask,
} from "./tasks";
import { createTemplate, deleteTemplate } from "./templates";
import { fetchWorkspace } from "./workspace";

const API_TASK = {
  id: 1,
  title: "Buy milk",
  description: null,
  status: "PENDING",
  priority: "MEDIUM",
  dueDate: "2026-12-10",
  categoryId: null,
  subtasks: [{ id: 2, title: "Find bag", completed: false }],
  position: 0,
  completedAt: null,
  createdAt: "2026-12-01T09:00:00.000Z",
  updatedAt: "2026-12-01T09:00:00.000Z",
};
const API_CATEGORY = { id: 3, name: "Work", color: "PURPLE" };
const API_TEMPLATE = {
  id: 4,
  name: "Weekly review",
  title: "Review the week",
  description: null,
  priority: "LOW",
  categoryId: 3,
  subtasks: ["Clear inbox"],
};
const NEW_TASK: NewTask = {
  title: "Buy milk",
  description: null,
  status: "PENDING",
  priority: "MEDIUM",
  dueDate: null,
  categoryId: null,
  subtasks: [],
};

/** Makes fetch answer every request with this GraphQL data. */
function respondWith(data: unknown) {
  const fetchMock = vi.fn<typeof fetch>(() =>
    Promise.resolve(Response.json({ data })),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

interface SentBody {
  query: string;
  variables: Record<string, unknown>;
}

function sentBody(fetchMock: ReturnType<typeof respondWith>): SentBody {
  const init = fetchMock.mock.calls[0][1];
  return JSON.parse(String(init?.body)) as SentBody;
}

describe("parseTask", () => {
  it("accepts a task in the shape the API sends", () => {
    expect(parseTask(API_TASK)).toEqual(API_TASK);
  });

  it.each([
    ["not an object", null],
    ["a list", [API_TASK]],
    ["an unknown status", { ...API_TASK, status: "DONE" }],
    ["a missing title", { ...API_TASK, title: undefined }],
    ["steps that are not a list", { ...API_TASK, subtasks: "none" }],
    [
      "a step without a flag",
      { ...API_TASK, subtasks: [{ id: 1, title: "A" }] },
    ],
  ])("rejects %s", (_, value) => {
    expect(() => parseTask(value)).toThrow(UNEXPECTED_SHAPE);
  });
});

describe("task operations", () => {
  const cases: [string, () => Promise<Task>, Record<string, unknown>][] = [
    ["createTask", () => createTask(NEW_TASK), { input: NEW_TASK }],
    [
      "updateTask",
      () => updateTask(1, { title: "Buy oat milk" }),
      { id: 1, input: { title: "Buy oat milk" } },
    ],
    ["toggleTask", () => toggleTask(1), { id: 1 }],
    ["deleteTask", () => deleteTask(1), { id: 1 }],
    ["restoreTask", () => restoreTask(1), { id: 1 }],
    ["addSubtask", () => addSubtask(1, "Pack"), { taskId: 1, title: "Pack" }],
    [
      "updateSubtask",
      () => updateSubtask(2, { completed: true }),
      { id: 2, input: { completed: true } },
    ],
    ["deleteSubtask", () => deleteSubtask(2), { id: 2 }],
  ];

  it.each(cases)(
    "%s sends its variables and returns the task",
    async (field, call, variables) => {
      const fetchMock = respondWith({ [field]: API_TASK });

      await expect(call()).resolves.toEqual(API_TASK);

      const body = sentBody(fetchMock);
      expect(body.query).toContain(`${field}(`);
      expect(body.variables).toEqual(variables);
    },
  );

  it("saves a new order and returns every task", async () => {
    const fetchMock = respondWith({ reorderTasks: [API_TASK] });

    await expect(reorderTasks([1])).resolves.toEqual([API_TASK]);
    expect(sentBody(fetchMock).variables).toEqual({ ids: [1] });
  });

  it("fails clearly when the API sends something unexpected", async () => {
    respondWith({ toggleTask: { id: 1 } });

    await expect(toggleTask(1)).rejects.toThrow(UNEXPECTED_SHAPE);
  });
});

describe("category and template operations", () => {
  it("creates, updates and deletes categories", async () => {
    const fetchMock = respondWith({
      createCategory: API_CATEGORY,
      updateCategory: API_CATEGORY,
      deleteCategory: API_CATEGORY,
    });

    await expect(
      createCategory({ name: "Work", color: "PURPLE" }),
    ).resolves.toEqual(API_CATEGORY);
    await expect(updateCategory(3, { color: "RED" })).resolves.toEqual(
      API_CATEGORY,
    );
    await expect(deleteCategory(3)).resolves.toEqual(API_CATEGORY);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("creates and deletes templates", async () => {
    respondWith({
      createTaskTemplate: API_TEMPLATE,
      deleteTaskTemplate: API_TEMPLATE,
    });

    await expect(
      createTemplate({
        name: "Weekly review",
        title: "Review the week",
        description: null,
        priority: "LOW",
        categoryId: 3,
        subtasks: ["Clear inbox"],
      }),
    ).resolves.toEqual(API_TEMPLATE);
    await expect(deleteTemplate(4)).resolves.toEqual(API_TEMPLATE);
  });

  it("rejects a template whose steps are not text", async () => {
    respondWith({ deleteTaskTemplate: { ...API_TEMPLATE, subtasks: [1] } });

    await expect(deleteTemplate(4)).rejects.toThrow(UNEXPECTED_SHAPE);
  });
});

describe("fetchWorkspace", () => {
  it("loads tasks, categories and templates in one request", async () => {
    const fetchMock = respondWith({
      tasks: [API_TASK],
      categories: [API_CATEGORY],
      taskTemplates: [API_TEMPLATE],
    });

    await expect(fetchWorkspace()).resolves.toEqual({
      tasks: [API_TASK],
      categories: [API_CATEGORY],
      templates: [API_TEMPLATE],
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
