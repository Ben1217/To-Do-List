import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as categoriesApi from "@/lib/api/categories";
import type { Workspace } from "@/lib/api/workspace";
import { makeCategory, makeTask } from "@/test/factories";
import { pinToday, renderApp } from "@/test/render-app";
import { CategoriesView } from "./CategoriesView";

vi.mock("@/lib/api/workspace");
vi.mock("@/lib/api/tasks");
vi.mock("@/lib/api/categories");
vi.mock("@/lib/api/templates");

const categories = vi.mocked(categoriesApi);

const WORK = makeCategory({ id: 2, name: "Work", color: "PURPLE" });
const HOME = makeCategory({ id: 3, name: "Home", color: "GREEN" });
const WORKSPACE: Workspace = {
  tasks: [
    makeTask({ id: 1, title: "Report", categoryId: 2 }),
    makeTask({ id: 2, title: "Slides", categoryId: 2 }),
    makeTask({ id: 3, title: "Old", categoryId: 2, status: "COMPLETED" }),
  ],
  categories: [WORK, HOME],
  templates: [],
};

function addForm() {
  return within(screen.getByRole("form", { name: "Add a category" }));
}

describe("CategoriesView", () => {
  beforeEach(() => {
    pinToday();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("lists categories with links to their open tasks", async () => {
    await renderApp(<CategoriesView />, WORKSPACE);

    expect(screen.getByRole("link", { name: /^2 open tasks\s*in Work$/ })).toHaveAttribute(
      "href",
      "/tasks?category=2",
    );
    expect(screen.getByRole("link", { name: /^0 open tasks\s*in Home$/ })).toBeInTheDocument();
  });

  it("adds a category with the chosen colour", async () => {
    categories.createCategory.mockImplementation(async (input) =>
      makeCategory({ ...input, id: 4 }),
    );
    const { user } = await renderApp(<CategoriesView />, WORKSPACE);

    await user.type(addForm().getByLabelText("Name"), "  Errands ");
    await user.click(addForm().getByRole("radio", { name: "Orange" }));
    await user.click(addForm().getByRole("button", { name: "Add category" }));

    expect(categories.createCategory).toHaveBeenCalledWith({
      name: "Errands",
      color: "ORANGE",
    });
    expect(await screen.findByText("Added category “Errands”")).toBeInTheDocument();
    expect(addForm().getByLabelText("Name")).toHaveValue("");
    expect(addForm().getByLabelText("Name")).toHaveFocus();
  });

  it("asks for a name and shows the API's refusal", async () => {
    categories.createCategory.mockRejectedValue(
      new Error("A category with this name already exists."),
    );
    const { user } = await renderApp(<CategoriesView />, WORKSPACE);

    await user.click(addForm().getByRole("button", { name: "Add category" }));
    expect(addForm().getByRole("alert")).toHaveTextContent("Give the category a name.");
    expect(categories.createCategory).not.toHaveBeenCalled();

    await user.type(addForm().getByLabelText("Name"), "Work{Enter}");
    expect(await addForm().findByRole("alert")).toHaveTextContent(
      "A category with this name already exists.",
    );
    expect(addForm().getByLabelText("Name")).toHaveValue("Work");
  });

  it("renames a category in a dialog", async () => {
    categories.updateCategory.mockImplementation(async (id, changes) =>
      makeCategory({ ...WORK, ...changes, id }),
    );
    const { user } = await renderApp(<CategoriesView />, WORKSPACE);

    await user.click(screen.getByRole("button", { name: "Edit “Work”" }));
    const dialog = within(screen.getByRole("dialog", { name: "Edit category" }));
    await user.clear(dialog.getByLabelText("Name"));
    await user.click(dialog.getByRole("button", { name: /^Save/ }));
    expect(dialog.getByRole("alert")).toHaveTextContent("Give the category a name.");

    await user.type(dialog.getByLabelText("Name"), "Office");
    await user.click(dialog.getByRole("button", { name: /^Save/ }));

    expect(categories.updateCategory).toHaveBeenCalledWith(2, {
      name: "Office",
      color: "PURPLE",
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByText("Office")).toBeInTheDocument();
  });

  it("keeps the edit dialog open when saving fails", async () => {
    categories.updateCategory.mockRejectedValue(new Error("Name taken"));
    const { user } = await renderApp(<CategoriesView />, WORKSPACE);

    await user.click(screen.getByRole("button", { name: "Edit “Home”" }));
    const dialog = within(screen.getByRole("dialog", { name: "Edit category" }));
    await user.type(dialog.getByLabelText("Name"), " office");
    await user.click(dialog.getByRole("button", { name: /^Save/ }));

    expect(await dialog.findByRole("alert")).toHaveTextContent("Name taken");
  });

  it("explains what happens to tasks before deleting a category", async () => {
    categories.deleteCategory.mockResolvedValue(WORK);
    const { user } = await renderApp(<CategoriesView />, WORKSPACE);

    await user.click(screen.getByRole("button", { name: "Delete “Work”" }));
    const dialog = within(screen.getByRole("dialog", { name: "Delete this category?" }));
    expect(dialog.getByText(/Its 3 tasks stay on your list/)).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Delete category" }));

    expect(categories.deleteCategory).toHaveBeenCalledWith(2);
    expect(await screen.findByText("Deleted category “Work”")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit “Work”" })).not.toBeInTheDocument();
  });

  it("keeps a category when deletion is cancelled", async () => {
    const { user } = await renderApp(<CategoriesView />, WORKSPACE);

    await user.click(screen.getByRole("button", { name: "Delete “Home”" }));
    expect(screen.getByText(/No tasks use it\./)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Keep category" }));

    expect(categories.deleteCategory).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Edit “Home”" })).toBeInTheDocument();
  });

  it("invites the user to add a first category", async () => {
    await renderApp(<CategoriesView />);

    expect(screen.getByText("No categories yet")).toBeInTheDocument();
  });
});
