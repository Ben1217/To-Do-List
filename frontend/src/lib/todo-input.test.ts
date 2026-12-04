import { describe, expect, it } from "vitest";
import {
  DESCRIPTION_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  newTodo,
  toDescription,
  todoChanges,
} from "./todo-input";
import type { Todo } from "./todos";

const TODO: Todo = {
  id: 1,
  title: "Buy milk",
  description: "2 litres",
  completed: false,
  createdAt: "2026-12-01T09:00:00.000Z",
  updatedAt: "2026-12-01T09:00:00.000Z",
};

describe("length limits", () => {
  it("match the limits the API enforces", () => {
    expect(TITLE_MAX_LENGTH).toBe(200);
    expect(DESCRIPTION_MAX_LENGTH).toBe(1000);
  });
});

describe("toDescription", () => {
  it("trims the text", () => {
    expect(toDescription("  2 litres ")).toBe("2 litres");
  });

  it("turns empty or blank text into null", () => {
    expect(toDescription("")).toBeNull();
    expect(toDescription("   ")).toBeNull();
  });
});

describe("newTodo", () => {
  it("trims the title and description", () => {
    expect(newTodo({ title: "  Buy milk ", description: " 2 litres " })).toEqual({
      title: "Buy milk",
      description: "2 litres",
    });
  });

  it("sends a blank description as null", () => {
    expect(newTodo({ title: "Buy milk", description: "  " })).toEqual({
      title: "Buy milk",
      description: null,
    });
  });
});

describe("todoChanges", () => {
  it("lists only the fields that changed, trimmed", () => {
    expect(
      todoChanges(TODO, { title: " Buy oat milk ", description: "2 litres" }),
    ).toEqual({ title: "Buy oat milk" });
  });

  it("sends a cleared description as null", () => {
    expect(todoChanges(TODO, { title: "Buy milk", description: " " })).toEqual(
      { description: null },
    );
  });

  it("is empty when nothing changed", () => {
    expect(
      todoChanges(TODO, { title: "Buy milk ", description: " 2 litres" }),
    ).toEqual({});
  });
});
