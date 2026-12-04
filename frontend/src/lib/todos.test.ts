import { describe, expect, it, vi } from "vitest";
import { graphqlRequest } from "./graphql";
import { createTodo, deleteTodo, fetchTodos, updateTodo, type Todo } from "./todos";

vi.mock("./graphql", () => ({ graphqlRequest: vi.fn() }));

const request = vi.mocked(graphqlRequest);

const TODO: Todo = {
  id: 1,
  title: "Buy milk",
  description: null,
  completed: false,
  createdAt: "2026-12-01T09:00:00.000Z",
  updatedAt: "2026-12-01T09:00:00.000Z",
};

describe("todo API", () => {
  it("fetchTodos asks for every to-do", async () => {
    request.mockResolvedValue({ todos: [TODO] });

    await expect(fetchTodos()).resolves.toEqual([TODO]);
    expect(request).toHaveBeenCalledWith(expect.stringContaining("todos {"));
  });

  it("createTodo sends the new to-do and returns the stored one", async () => {
    request.mockResolvedValue({ createTodo: TODO });

    await expect(
      createTodo({ title: "Buy milk", description: null }),
    ).resolves.toEqual(TODO);
    expect(request).toHaveBeenCalledWith(
      expect.stringContaining("createTodo(input: $input)"),
      { input: { title: "Buy milk", description: null } },
    );
  });

  it("updateTodo sends the id and only the changed fields", async () => {
    const done = { ...TODO, completed: true };
    request.mockResolvedValue({ updateTodo: done });

    await expect(updateTodo(1, { completed: true })).resolves.toEqual(done);
    expect(request).toHaveBeenCalledWith(
      expect.stringContaining("updateTodo(id: $id, input: $input)"),
      { id: 1, input: { completed: true } },
    );
  });

  it("deleteTodo sends the id and returns the deleted to-do", async () => {
    request.mockResolvedValue({ deleteTodo: TODO });

    await expect(deleteTodo(1)).resolves.toEqual(TODO);
    expect(request).toHaveBeenCalledWith(
      expect.stringContaining("deleteTodo(id: $id)"),
      { id: 1 },
    );
  });
});

describe("todo API responses", () => {
  it("rejects a list that is not an array", async () => {
    request.mockResolvedValue({ todos: null });

    await expect(fetchTodos()).rejects.toThrow(/unexpected/i);
  });

  it("rejects a to-do with a field of the wrong type", async () => {
    request.mockResolvedValue({ todos: [{ ...TODO, id: "1" }] });

    await expect(fetchTodos()).rejects.toThrow(/unexpected/i);
  });

  it("rejects a to-do with a missing field", async () => {
    const withoutCompleted = Object.fromEntries(
      Object.entries(TODO).filter(([key]) => key !== "completed"),
    );
    request.mockResolvedValue({ createTodo: withoutCompleted });

    await expect(
      createTodo({ title: "Buy milk", description: null }),
    ).rejects.toThrow(/unexpected/i);
  });

  it("rejects a mutation that returns no to-do", async () => {
    request.mockResolvedValue({ updateTodo: null });

    await expect(updateTodo(1, { completed: true })).rejects.toThrow(
      /unexpected/i,
    );
  });

  it("accepts a to-do with a description", async () => {
    const withDescription = { ...TODO, description: "2 litres" };
    request.mockResolvedValue({ deleteTodo: withDescription });

    await expect(deleteTodo(1)).resolves.toEqual(withDescription);
  });
});
