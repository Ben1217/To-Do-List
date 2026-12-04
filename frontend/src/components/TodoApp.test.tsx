import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { GraphQLRequestError } from "@/lib/graphql";
import {
  createTodo,
  deleteTodo,
  fetchTodos,
  updateTodo,
  type Todo,
} from "@/lib/todos";
import { TodoApp } from "./TodoApp";

vi.mock("@/lib/todos", () => ({
  fetchTodos: vi.fn(),
  createTodo: vi.fn(),
  updateTodo: vi.fn(),
  deleteTodo: vi.fn(),
}));

const MILK: Todo = {
  id: 1,
  title: "Buy milk",
  description: "2 litres",
  completed: false,
  createdAt: "2026-12-01T09:00:00.000Z",
  updatedAt: "2026-12-01T09:00:00.000Z",
};
const DOG: Todo = {
  id: 2,
  title: "Walk the dog",
  description: null,
  completed: true,
  createdAt: "2026-11-30T09:00:00.000Z",
  updatedAt: "2026-11-30T09:00:00.000Z",
};

const GONE_MESSAGE =
  "That to-do no longer exists, so it was removed from the list.";

async function renderWith(todos: Todo[]) {
  vi.mocked(fetchTodos).mockResolvedValue(todos);
  render(<TodoApp />);
  if (todos.length > 0) {
    await screen.findByText(todos[0].title);
  }
}

describe("TodoApp", () => {
  it("shows the to-dos from the API with how many are left", async () => {
    await renderWith([MILK, DOG]);

    expect(screen.getByRole("checkbox", { name: "Buy milk" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Walk the dog" })).toBeChecked();
    expect(screen.getByText("2 litres")).toBeInTheDocument();
    expect(screen.getByText("1 of 2 remaining")).toBeInTheDocument();
  });

  it("says so when there is nothing to do", async () => {
    await renderWith([]);

    expect(await screen.findByText(/nothing to do yet/i)).toBeInTheDocument();
  });

  it("shows why the list could not be loaded", async () => {
    vi.mocked(fetchTodos).mockRejectedValue(
      new Error("Could not reach the to-do API."),
    );

    render(<TodoApp />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not reach the to-do API.",
    );
  });

  it("offers to try again when the list could not be loaded", async () => {
    const user = userEvent.setup();
    vi.mocked(fetchTodos)
      .mockRejectedValueOnce(new Error("Could not reach the to-do API."))
      .mockResolvedValueOnce([MILK]);
    render(<TodoApp />);
    const tryAgain = await screen.findByRole("button", { name: "Try again" });

    await user.type(screen.getByLabelText("Title"), "Walk the dog");
    expect(screen.getByRole("button", { name: "Add" })).toBeDisabled();

    await user.click(tryAgain);

    expect(await screen.findByText("Buy milk")).toBeInTheDocument();
    expect(fetchTodos).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add" })).toBeEnabled();
  });

  it("lets a to-do be added only once the list has loaded", async () => {
    const user = userEvent.setup();
    const loading = Promise.withResolvers<Todo[]>();
    vi.mocked(fetchTodos).mockReturnValue(loading.promise);
    render(<TodoApp />);

    await user.type(screen.getByLabelText("Title"), "Buy milk");
    expect(screen.getByRole("button", { name: "Add" })).toBeDisabled();

    await act(async () => {
      loading.resolve([DOG]);
    });

    expect(screen.getByText("Walk the dog")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add" })).toBeEnabled();
  });

  it("adds a to-do to the top of the list and clears the form", async () => {
    const user = userEvent.setup();
    await renderWith([DOG]);
    vi.mocked(createTodo).mockResolvedValue(MILK);

    await user.type(screen.getByLabelText("Title"), "  Buy milk ");
    await user.type(screen.getByLabelText("Description (optional)"), "2 litres");
    await user.click(screen.getByRole("button", { name: "Add" }));

    expect(createTodo).toHaveBeenCalledWith({
      title: "Buy milk",
      description: "2 litres",
    });
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Buy milk");
    expect(screen.getByLabelText("Title")).toHaveValue("");
  });

  it("does not let a blank title be added", async () => {
    const user = userEvent.setup();
    await renderWith([]);

    await user.type(screen.getByLabelText("Title"), "   ");

    expect(screen.getByRole("button", { name: "Add" })).toBeDisabled();
  });

  it("marks a to-do as done", async () => {
    const user = userEvent.setup();
    await renderWith([MILK]);
    vi.mocked(updateTodo).mockResolvedValue({ ...MILK, completed: true });

    await user.click(screen.getByRole("checkbox", { name: "Buy milk" }));

    expect(updateTodo).toHaveBeenCalledWith(1, { completed: true });
    expect(screen.getByRole("checkbox", { name: "Buy milk" })).toBeChecked();
    expect(screen.getByText("0 of 1 remaining")).toBeInTheDocument();
  });

  it("edits the title and description of a to-do", async () => {
    const user = userEvent.setup();
    await renderWith([MILK]);
    vi.mocked(updateTodo).mockResolvedValue({
      ...MILK,
      title: "Buy oat milk",
      description: null,
    });

    await user.click(screen.getByRole("button", { name: 'Edit "Buy milk"' }));
    await user.clear(screen.getByLabelText("Edit title"));
    await user.type(screen.getByLabelText("Edit title"), "Buy oat milk");
    await user.clear(screen.getByLabelText("Edit description"));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(updateTodo).toHaveBeenCalledWith(1, {
      title: "Buy oat milk",
      description: null,
    });
    expect(
      screen.getByRole("checkbox", { name: "Buy oat milk" }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Edit title")).not.toBeInTheDocument();
  });

  it("cancels an edit without saving", async () => {
    const user = userEvent.setup();
    await renderWith([MILK]);

    await user.click(screen.getByRole("button", { name: 'Edit "Buy milk"' }));
    await user.type(screen.getByLabelText("Edit title"), " later");
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(updateTodo).not.toHaveBeenCalled();
    expect(screen.getByRole("checkbox", { name: "Buy milk" })).toBeInTheDocument();
  });

  it("deletes a to-do", async () => {
    const user = userEvent.setup();
    await renderWith([MILK, DOG]);
    vi.mocked(deleteTodo).mockResolvedValue(MILK);

    await user.click(screen.getByRole("button", { name: 'Delete "Buy milk"' }));

    expect(deleteTodo).toHaveBeenCalledWith(1);
    expect(screen.queryByText("Buy milk")).not.toBeInTheDocument();
    expect(screen.getByText("Walk the dog")).toBeInTheDocument();
  });

  it("shows the error and keeps the to-do when an action fails", async () => {
    const user = userEvent.setup();
    await renderWith([MILK]);
    vi.mocked(deleteTodo).mockRejectedValue(
      new Error("Could not reach the to-do API."),
    );

    await user.click(screen.getByRole("button", { name: 'Delete "Buy milk"' }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not reach the to-do API.",
    );
    expect(screen.getByText("Buy milk")).toBeInTheDocument();
  });

  it("removes a to-do that was already deleted elsewhere when deleting it", async () => {
    const user = userEvent.setup();
    await renderWith([MILK, DOG]);
    vi.mocked(deleteTodo).mockRejectedValue(
      new GraphQLRequestError("No to-do has id 1.", "NOT_FOUND"),
    );

    await user.click(screen.getByRole("button", { name: 'Delete "Buy milk"' }));

    expect(await screen.findByRole("alert")).toHaveTextContent(GONE_MESSAGE);
    expect(screen.queryByText("Buy milk")).not.toBeInTheDocument();
    expect(screen.getByText("Walk the dog")).toBeInTheDocument();
  });

  it("removes a to-do that was already deleted elsewhere when updating it", async () => {
    const user = userEvent.setup();
    await renderWith([MILK, DOG]);
    vi.mocked(updateTodo).mockRejectedValue(
      new GraphQLRequestError("No to-do has id 1.", "NOT_FOUND"),
    );

    await user.click(screen.getByRole("checkbox", { name: "Buy milk" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(GONE_MESSAGE);
    expect(screen.queryByText("Buy milk")).not.toBeInTheDocument();
    expect(screen.getByText("0 of 1 remaining")).toBeInTheDocument();
  });
});
