import { describe, expect, it } from "vitest";
import { decemberAt, makeTask } from "@/test/factories";
import {
  byDueDate,
  byNewest,
  byPosition,
  byPriority,
  completionDay,
  countTasks,
  dailyProgress,
  dueWithin,
  groupCompleted,
  groupToday,
  groupUpcoming,
  isDueToday,
  isOverdue,
  isUpcoming,
  sortTasks,
  subtaskProgress,
} from "./task-views";
import type { Task } from "./types";

const TODAY = "2026-12-05";
const ids = (tasks: readonly Task[]): number[] => tasks.map((task) => task.id);

/** Overdue, due today, done today, done yesterday and upcoming tasks. */
const TASKS: readonly Task[] = [
  makeTask({ id: 1, dueDate: "2026-12-03", priority: "LOW" }),
  makeTask({ id: 2, dueDate: "2026-12-01" }),
  makeTask({ id: 3, dueDate: TODAY, priority: "LOW" }),
  makeTask({ id: 4, dueDate: TODAY, priority: "HIGH" }),
  makeTask({ id: 5, status: "COMPLETED", completedAt: decemberAt(5, 9) }),
  makeTask({
    id: 6,
    status: "COMPLETED",
    completedAt: decemberAt(5, 15),
    dueDate: TODAY,
  }),
  makeTask({ id: 7, status: "COMPLETED", completedAt: decemberAt(4) }),
  makeTask({ id: 8, dueDate: "2026-12-06" }),
  makeTask({ id: 9, dueDate: "2026-12-06", priority: "HIGH" }),
  makeTask({ id: 10, dueDate: "2026-12-12", status: "IN_PROGRESS" }),
];

describe("task states", () => {
  it("calls an open task overdue once its due date has passed", () => {
    const late = makeTask({ dueDate: "2026-12-04" });

    expect(isOverdue(late, TODAY)).toBe(true);
    expect(isOverdue({ ...late, status: "COMPLETED" }, TODAY)).toBe(false);
    expect(isOverdue(makeTask({ dueDate: TODAY }), TODAY)).toBe(false);
    expect(isOverdue(makeTask(), TODAY)).toBe(false);
  });

  it("tells tasks due today from upcoming ones", () => {
    expect(isDueToday(makeTask({ dueDate: TODAY }), TODAY)).toBe(true);
    expect(isUpcoming(makeTask({ dueDate: "2026-12-06" }), TODAY)).toBe(true);
    expect(isUpcoming(makeTask({ dueDate: TODAY }), TODAY)).toBe(false);
    expect(isUpcoming(makeTask(), TODAY)).toBe(false);
  });

  it("finds the local day a task was completed, or its last update without one", () => {
    expect(
      completionDay(
        makeTask({ status: "COMPLETED", completedAt: decemberAt(5) }),
      ),
    ).toBe(TODAY);
    expect(
      completionDay(
        makeTask({
          status: "COMPLETED",
          completedAt: null,
          updatedAt: decemberAt(4),
        }),
      ),
    ).toBe("2026-12-04");
    expect(completionDay(makeTask())).toBeNull();
  });
});

describe("sorting", () => {
  it("puts the earliest due date first and undated tasks last", () => {
    const tasks = [
      makeTask({ id: 1, dueDate: null }),
      makeTask({ id: 2, dueDate: "2026-12-09", priority: "LOW" }),
      makeTask({ id: 3, dueDate: null }),
      makeTask({ id: 4, dueDate: "2026-12-09", priority: "HIGH" }),
      makeTask({ id: 5, dueDate: "2026-12-06" }),
    ];

    expect(ids(sortTasks(tasks, byDueDate, byPriority, byPosition))).toEqual([
      5, 4, 2, 3, 1,
    ]);
  });

  it("keeps the user's order, newest first when positions tie", () => {
    const tasks = [
      makeTask({ id: 1, position: 1 }),
      makeTask({ id: 2, position: 0 }),
      makeTask({ id: 3, position: 1 }),
    ];

    expect(ids(sortTasks(tasks, byPosition))).toEqual([2, 3, 1]);
  });

  it("sorts the most recently created first", () => {
    const tasks = [
      makeTask({ id: 1, createdAt: decemberAt(1) }),
      makeTask({ id: 2, createdAt: decemberAt(3) }),
      makeTask({ id: 3, createdAt: decemberAt(2) }),
    ];

    expect(ids(sortTasks(tasks, byNewest))).toEqual([2, 3, 1]);
  });

  it("leaves the list it was given unchanged", () => {
    const tasks = [makeTask({ id: 1, position: 1 }), makeTask({ id: 2 })];

    sortTasks(tasks, byPosition);

    expect(ids(tasks)).toEqual([1, 2]);
  });
});

describe("views", () => {
  it("groups today's work into overdue, due today and completed today", () => {
    const groups = groupToday(TASKS, TODAY);

    expect(ids(groups.overdue)).toEqual([2, 1]);
    expect(ids(groups.dueToday)).toEqual([4, 3]);
    expect(ids(groups.completedToday)).toEqual([6, 5]);
  });

  it("measures today's progress against what was due or overdue", () => {
    expect(dailyProgress(TASKS, TODAY)).toEqual({
      done: 2,
      total: 6,
      percent: 33,
    });
    expect(dailyProgress([], TODAY)).toEqual({ done: 0, total: 0, percent: 0 });
  });

  it("groups upcoming tasks by day, soonest first", () => {
    const groups = groupUpcoming(TASKS, TODAY);

    expect(
      groups.map((group) => [group.date, ids(group.tasks)]),
    ).toEqual([
      ["2026-12-06", [9, 8]],
      ["2026-12-12", [10]],
    ]);
  });

  it("groups completed tasks by the day they were done, latest first", () => {
    const groups = groupCompleted(TASKS);

    expect(
      groups.map((group) => [group.date, ids(group.tasks)]),
    ).toEqual([
      [TODAY, [6, 5]],
      ["2026-12-04", [7]],
    ]);
  });

  it("lists open tasks due in the next few days, today included", () => {
    expect(ids(dueWithin(TASKS, TODAY, 7))).toEqual([4, 3, 9, 8]);
    expect(ids(dueWithin(TASKS, TODAY, 8))).toEqual([4, 3, 9, 8, 10]);
  });

  it("counts the tasks in each view", () => {
    expect(countTasks(TASKS, TODAY)).toEqual({
      open: 7,
      today: 4,
      overdue: 2,
      upcoming: 3,
      completed: 3,
    });
  });

  it("counts the finished steps of a task", () => {
    const task = makeTask({
      subtasks: [
        { id: 1, title: "A", completed: true },
        { id: 2, title: "B", completed: false },
      ],
    });

    expect(subtaskProgress(task)).toEqual({ done: 1, total: 2 });
  });
});
