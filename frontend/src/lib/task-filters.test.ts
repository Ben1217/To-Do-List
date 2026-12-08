import { describe, expect, it } from "vitest";
import { decemberAt, makeCategory, makeTask } from "@/test/factories";
import {
  applyFilters,
  DEFAULT_FILTERS,
  filtersFromParams,
  filtersToSearch,
  hasActiveFilters,
  withKnownCategory,
  type TaskFilters,
} from "./task-filters";
import type { Task } from "./types";

const TODAY = "2026-12-05";

const TASKS: readonly Task[] = [
  makeTask({
    id: 1,
    title: "Buy milk",
    priority: "HIGH",
    categoryId: 1,
    dueDate: "2026-12-04",
  }),
  makeTask({
    id: 2,
    title: "Call mum",
    description: "Ask about the MILK run",
    status: "IN_PROGRESS",
    priority: "LOW",
    dueDate: TODAY,
  }),
  makeTask({ id: 3, title: "Pay rent", status: "COMPLETED", categoryId: 1 }),
  makeTask({ id: 4, title: "Plan trip", categoryId: 2, dueDate: "2026-12-11" }),
  makeTask({
    id: 5,
    title: "Book flights",
    priority: "LOW",
    categoryId: 2,
    dueDate: "2026-12-12",
  }),
].map((task) => ({
  ...task,
  position: task.id,
  createdAt: decemberAt(task.id),
}));

function matching(filters: Partial<TaskFilters>): number[] {
  return applyFilters(TASKS, { ...DEFAULT_FILTERS, ...filters }, TODAY).map(
    (task) => task.id,
  );
}

describe("filters in the URL", () => {
  const filters: TaskFilters = {
    query: "milk",
    status: "all",
    priority: "HIGH",
    category: 3,
    due: "week",
    sort: "due",
  };

  it("leaves defaults out of the URL", () => {
    expect(filtersToSearch(DEFAULT_FILTERS)).toBe("");
    expect(filtersToSearch({ ...DEFAULT_FILTERS, category: "none" })).toBe(
      "?category=none",
    );
  });

  it("reads back the filters it writes", () => {
    const search = filtersToSearch(filters);

    expect(search).toBe(
      "?q=milk&status=all&priority=HIGH&category=3&due=week&sort=due",
    );
    expect(filtersFromParams(new URLSearchParams(search))).toEqual(filters);
  });

  it("ignores values it does not know", () => {
    const params = new URLSearchParams(
      "status=done&priority=URGENT&category=abc&due=later&sort=random",
    );

    expect(filtersFromParams(params)).toEqual(DEFAULT_FILTERS);
    expect(filtersFromParams(new URLSearchParams("category=0")).category).toBe(
      "any",
    );
  });

  it("reports whether anything but the sort order is filtering", () => {
    expect(hasActiveFilters(DEFAULT_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, sort: "due" })).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, query: "  " })).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, query: "milk" })).toBe(true);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, status: "all" })).toBe(true);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, priority: "LOW" })).toBe(
      true,
    );
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, category: "none" })).toBe(
      true,
    );
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, due: "none" })).toBe(true);
  });
});

describe("withKnownCategory", () => {
  const categories = [makeCategory({ id: 1 })];

  it("drops a category that no longer exists, such as one from an old link", () => {
    const old: TaskFilters = { ...DEFAULT_FILTERS, category: 99, priority: "HIGH" };

    expect(withKnownCategory(old, categories)).toEqual({ ...old, category: "any" });
  });

  it("keeps a category that exists, and the no-category filter", () => {
    const known: TaskFilters = { ...DEFAULT_FILTERS, category: 1 };
    const none: TaskFilters = { ...DEFAULT_FILTERS, category: "none" };

    expect(withKnownCategory(known, categories)).toBe(known);
    expect(withKnownCategory(none, [])).toBe(none);
  });
});

describe("applyFilters", () => {
  it("shows tasks that are not completed, in the user's order, by default", () => {
    expect(matching({})).toEqual([1, 2, 4, 5]);
  });

  it("searches titles and notes, ignoring case", () => {
    expect(matching({ query: "  milk " })).toEqual([1, 2]);
    expect(matching({ query: "TRIP" })).toEqual([4]);
  });

  it("filters by status", () => {
    expect(matching({ status: "all" })).toEqual([1, 2, 3, 4, 5]);
    expect(matching({ status: "COMPLETED" })).toEqual([3]);
    expect(matching({ status: "IN_PROGRESS" })).toEqual([2]);
    expect(matching({ status: "PENDING" })).toEqual([1, 4, 5]);
  });

  it("filters by priority", () => {
    expect(matching({ priority: "LOW" })).toEqual([2, 5]);
  });

  it("filters by category, or by having none", () => {
    expect(matching({ category: 2 })).toEqual([4, 5]);
    expect(matching({ category: "none" })).toEqual([2]);
  });

  it("filters by due date", () => {
    expect(matching({ due: "overdue" })).toEqual([1]);
    expect(matching({ due: "today" })).toEqual([2]);
    expect(matching({ due: "week" })).toEqual([2, 4]);
    expect(matching({ due: "none", status: "all" })).toEqual([3]);
  });

  it("sorts by due date, priority or newest", () => {
    expect(matching({ sort: "due" })).toEqual([1, 2, 4, 5]);
    expect(matching({ sort: "priority" })).toEqual([1, 4, 2, 5]);
    expect(matching({ sort: "newest" })).toEqual([5, 4, 2, 1]);
  });
});
