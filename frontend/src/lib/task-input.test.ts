import { describe, expect, it } from "vitest";
import { makeTask, makeTemplate } from "@/test/factories";
import {
  draftFromTask,
  draftFromTemplate,
  EMPTY_DRAFT,
  templateFromTask,
  titleError,
  toNewTask,
  toTaskChanges,
} from "./task-input";

const TASK = makeTask({
  title: "Buy milk",
  description: "2L",
  priority: "HIGH",
  dueDate: "2026-12-10",
  categoryId: 3,
  subtasks: [{ id: 1, title: "Find bag", completed: false }],
});

describe("task drafts", () => {
  it("fills the form from a task", () => {
    expect(draftFromTask(TASK)).toEqual({
      title: "Buy milk",
      description: "2L",
      status: "PENDING",
      priority: "HIGH",
      dueDate: "2026-12-10",
      categoryId: "3",
      subtasks: [],
    });
    expect(draftFromTask(makeTask())).toMatchObject({
      description: "",
      dueDate: "",
      categoryId: "",
    });
  });

  it("fills the form from a template, keeping the status and due date", () => {
    const template = makeTemplate({
      title: "Review the week",
      description: "Every Friday",
      priority: "LOW",
      categoryId: 2,
      subtasks: ["Clear inbox"],
    });
    const draft = {
      ...EMPTY_DRAFT,
      status: "IN_PROGRESS" as const,
      dueDate: "2026-12-11",
    };

    expect(draftFromTemplate(template, draft)).toEqual({
      title: "Review the week",
      description: "Every Friday",
      status: "IN_PROGRESS",
      priority: "LOW",
      dueDate: "2026-12-11",
      categoryId: "2",
      subtasks: ["Clear inbox"],
    });
    expect(
      draftFromTemplate(makeTemplate(), EMPTY_DRAFT).categoryId,
    ).toBe("");
  });

  it("turns a draft into a new task, trimming text and dropping blanks", () => {
    expect(
      toNewTask({
        ...EMPTY_DRAFT,
        title: "  Plan trip ",
        description: "   ",
        categoryId: "4",
        subtasks: [" Book ", " ", "Pack"],
      }),
    ).toEqual({
      title: "Plan trip",
      description: null,
      status: "PENDING",
      priority: "MEDIUM",
      dueDate: null,
      categoryId: 4,
      subtasks: ["Book", "Pack"],
    });
  });

  it("sends only the fields an edit changed, and null to clear one", () => {
    const draft = draftFromTask(TASK);

    expect(toTaskChanges(TASK, draft)).toEqual({});
    expect(
      toTaskChanges(TASK, {
        ...draft,
        title: " Buy oat milk ",
        dueDate: "",
        categoryId: "",
        status: "COMPLETED",
      }),
    ).toEqual({
      title: "Buy oat milk",
      status: "COMPLETED",
      dueDate: null,
      categoryId: null,
    });
    expect(
      toTaskChanges(TASK, { ...draft, description: "", priority: "LOW" }),
    ).toEqual({ description: null, priority: "LOW" });
  });

  it("asks for a title when there is none", () => {
    expect(titleError("   ")).toBe("Give the task a title.");
    expect(titleError("Buy milk")).toBeNull();
  });

  it("makes a template from a task and its steps", () => {
    expect(templateFromTask("  Shopping ", TASK)).toEqual({
      name: "Shopping",
      title: "Buy milk",
      description: "2L",
      priority: "HIGH",
      categoryId: 3,
      subtasks: ["Find bag"],
    });
  });
});
