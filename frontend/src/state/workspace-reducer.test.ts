import { describe, expect, it } from "vitest";
import { makeCategory, makeTask, makeTemplate } from "@/test/factories";
import {
  INITIAL_WORKSPACE,
  workspaceReducer,
  type WorkspaceState,
} from "./workspace-reducer";

const READY: WorkspaceState = workspaceReducer(INITIAL_WORKSPACE, {
  type: "loaded",
  workspace: {
    tasks: [makeTask({ id: 1, categoryId: 2 }), makeTask({ id: 2 })],
    categories: [
      makeCategory({ id: 2, name: "work" }),
      makeCategory({ id: 3, name: "Errands" }),
    ],
    templates: [makeTemplate({ id: 4, categoryId: 2 })],
  },
});

describe("workspaceReducer", () => {
  it("stores what was loaded, with categories in name order", () => {
    expect(READY.status).toBe("ready");
    expect(READY.categories.map((category) => category.name)).toEqual([
      "Errands",
      "work",
    ]);
  });

  it("records a failed load and clears it when loading again", () => {
    const failed = workspaceReducer(READY, {
      type: "failed",
      message: "Offline",
    });

    expect(failed).toMatchObject({ status: "error", error: "Offline" });
    expect(workspaceReducer(failed, { type: "loading" })).toMatchObject({
      status: "loading",
      error: null,
    });
  });

  it("adds a new task first and replaces an existing one in place", () => {
    const added = workspaceReducer(READY, {
      type: "taskSaved",
      task: makeTask({ id: 9 }),
    });
    const edited = workspaceReducer(added, {
      type: "taskSaved",
      task: makeTask({ id: 2, title: "Renamed" }),
    });

    expect(edited.tasks.map((task) => task.id)).toEqual([9, 1, 2]);
    expect(edited.tasks[2].title).toBe("Renamed");
    expect(READY.tasks).toHaveLength(2);
  });

  it("removes a task", () => {
    const removed = workspaceReducer(READY, { type: "taskRemoved", id: 1 });

    expect(removed.tasks.map((task) => task.id)).toEqual([2]);
  });

  it("moves tasks to new places and leaves everything else as it is", () => {
    const moved = workspaceReducer(READY, {
      type: "positionsChanged",
      positions: new Map([
        [1, 1],
        [2, 0],
        [99, 2],
      ]),
    });

    expect(moved.tasks).toEqual([{ ...READY.tasks[0], position: 1 }, READY.tasks[1]]);
    expect(moved.tasks[1]).toBe(READY.tasks[1]);
  });

  it("keeps a saved task where it is on screen, since only reordering moves tasks", () => {
    const moved = workspaceReducer(READY, {
      type: "positionsChanged",
      positions: new Map([[1, 5]]),
    });
    const saved = workspaceReducer(moved, {
      type: "taskSaved",
      task: makeTask({ id: 1, title: "Renamed", position: 0 }),
    });

    expect(saved.tasks[0]).toMatchObject({ id: 1, title: "Renamed", position: 5 });
  });

  it("keeps what the user added while the workspace was loading", () => {
    const added = [
      { type: "taskSaved", task: makeTask({ id: 9 }) },
      { type: "categorySaved", category: makeCategory({ id: 8, name: "Garden" }) },
      { type: "templateSaved", template: makeTemplate({ id: 7, name: "Weekly" }) },
    ] as const;
    const waiting = added.reduce(workspaceReducer, INITIAL_WORKSPACE);

    const loaded = workspaceReducer(waiting, {
      type: "loaded",
      workspace: {
        tasks: [makeTask({ id: 1 }), makeTask({ id: 9, title: "From the API" })],
        categories: [makeCategory({ id: 2, name: "Work" })],
        templates: [],
      },
    });

    expect(loaded.tasks.map((task) => [task.id, task.title])).toEqual([
      [1, "Task"],
      [9, "From the API"],
    ]);
    expect(loaded.categories.map((category) => category.id)).toEqual([8, 2]);
    expect(loaded.templates.map((template) => template.id)).toEqual([7]);
  });

  it("keeps categories sorted as they are saved", () => {
    const state = workspaceReducer(READY, {
      type: "categorySaved",
      category: makeCategory({ id: 5, name: "Home" }),
    });

    expect(state.categories.map((category) => category.name)).toEqual([
      "Errands",
      "Home",
      "work",
    ]);
  });

  it("leaves tasks and templates without a category when it is deleted", () => {
    const state = workspaceReducer(READY, { type: "categoryRemoved", id: 2 });

    expect(state.categories.map((category) => category.id)).toEqual([3]);
    expect(state.tasks[0].categoryId).toBeNull();
    expect(state.templates[0].categoryId).toBeNull();
  });

  it("saves and removes templates", () => {
    const saved = workspaceReducer(READY, {
      type: "templateSaved",
      template: makeTemplate({ id: 6, name: "Agenda" }),
    });
    const removed = workspaceReducer(saved, { type: "templateRemoved", id: 4 });

    expect(saved.templates.map((template) => template.name)).toEqual([
      "Agenda",
      "Weekly review",
    ]);
    expect(removed.templates.map((template) => template.id)).toEqual([6]);
  });
});
