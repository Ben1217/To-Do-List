import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as tasksApi from "@/lib/api/tasks";
import { fetchWorkspace, type Workspace } from "@/lib/api/workspace";
import { decemberAt, makeCategory, makeTask } from "@/test/factories";
import { pinToday, renderApp } from "@/test/render-app";
import { TasksView } from "./TasksView";

vi.mock("@/lib/api/workspace");
vi.mock("@/lib/api/tasks");
vi.mock("@/lib/api/categories");
vi.mock("@/lib/api/templates");
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
  usePathname: () => window.location.pathname,
  useRouter: () => ({ push: () => undefined }),
}));

const tasks = vi.mocked(tasksApi);

const HOME = makeCategory({ id: 1, name: "Home", color: "GREEN" });
const WORK = makeCategory({ id: 2, name: "Work" });
const RENT = makeTask({
  id: 1,
  title: "Pay rent",
  priority: "HIGH",
  dueDate: "2026-12-03",
  categoryId: 1,
  position: 0,
});
const MILK = makeTask({
  id: 2,
  title: "Buy milk",
  priority: "LOW",
  dueDate: "2026-12-05",
  position: 1,
});
const REPORT = makeTask({
  id: 3,
  title: "Write report",
  description: "Quarterly numbers",
  dueDate: "2026-12-09",
  categoryId: 2,
  position: 2,
  subtasks: [{ id: 30, title: "Gather figures", completed: true }],
});
const CHORE = makeTask({
  id: 4,
  title: "Old chore",
  status: "COMPLETED",
  completedAt: decemberAt(4),
  position: 3,
});
const WORKSPACE: Workspace = {
  tasks: [RENT, MILK, REPORT, CHORE],
  categories: [HOME, WORK],
  templates: [],
};

/** The task titles in the list, top to bottom. */
function visibleTitles(): string[] {
  const list = screen.getByRole("list", { name: "Tasks" });
  return within(list)
    .getAllByRole("button", { name: /^(?!Move|Delete|Drag)/ })
    .map((button) => button.textContent ?? "");
}

describe("TasksView", () => {
  beforeEach(() => {
    pinToday();
    window.history.replaceState(null, "", "/tasks");
  });

  afterEach(() => {
    vi.useRealTimers();
    window.history.replaceState(null, "", "/");
  });

  it("lists open tasks in the user's order with their details", async () => {
    await renderApp(<TasksView />, WORKSPACE);

    expect(visibleTitles()).toEqual(["Pay rent", "Buy milk", "Write report"]);
    expect(screen.getByText("3 tasks")).toHaveAttribute("role", "status");
    expect(screen.getByText(/Overdue ·/)).toBeInTheDocument();
    expect(screen.getByText("1 of 1 steps done")).toBeInTheDocument();
  });

  it("filters by search, keeps it in the URL and clears it", async () => {
    const { user } = await renderApp(<TasksView />, WORKSPACE);

    await user.type(screen.getByLabelText("Search tasks"), "quarterly");

    expect(visibleTitles()).toEqual(["Write report"]);
    expect(window.location.search).toBe("?q=quarterly");

    await user.type(screen.getByLabelText("Search tasks"), "zzz");
    expect(screen.getByText("No tasks match")).toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: "Clear filters" })[0]);
    expect(visibleTitles()).toHaveLength(3);
    expect(window.location.search).toBe("");
  });

  it("starts from the filters in the URL", async () => {
    window.history.replaceState(null, "", "/tasks?category=2");

    await renderApp(<TasksView />, WORKSPACE);

    expect(visibleTitles()).toEqual(["Write report"]);
    expect(screen.getByLabelText("Category")).toHaveValue("2");
  });

  it("ignores a category in the URL that no longer exists", async () => {
    window.history.replaceState(null, "", "/tasks?category=99");

    await renderApp(<TasksView />, WORKSPACE);

    expect(visibleTitles()).toHaveLength(3);
    expect(screen.getByLabelText("Category")).toHaveValue("any");
  });

  it("sorts by priority and shows completed tasks on request", async () => {
    const { user } = await renderApp(<TasksView />, WORKSPACE);

    await user.selectOptions(screen.getByLabelText("Sort by"), "priority");
    expect(visibleTitles()).toEqual(["Pay rent", "Write report", "Buy milk"]);

    await user.selectOptions(screen.getByLabelText("Status"), "COMPLETED");
    expect(visibleTitles()).toEqual(["Old chore"]);
  });

  it("filters by priority and due date together", async () => {
    const { user } = await renderApp(<TasksView />, WORKSPACE);

    await user.selectOptions(screen.getByLabelText("Priority"), "LOW");
    expect(visibleTitles()).toEqual(["Buy milk"]);
    expect(window.location.search).toBe("?priority=LOW");

    await user.selectOptions(screen.getByLabelText("Priority"), "any");
    await user.selectOptions(screen.getByLabelText("Due"), "overdue");
    expect(visibleTitles()).toEqual(["Pay rent"]);

    await user.selectOptions(screen.getByLabelText("Category"), "none");
    expect(screen.getByText("No tasks match")).toBeInTheDocument();
  });

  it("adds a quick task with the category being filtered", async () => {
    window.history.replaceState(null, "", "/tasks?category=1");
    tasks.createTask.mockImplementation(async (input) =>
      makeTask({ ...input, id: 9, subtasks: [], position: 4 }),
    );
    const { user } = await renderApp(<TasksView />, WORKSPACE);

    await user.type(screen.getByLabelText("Add a task"), "Fix the tap{Enter}");

    expect(tasks.createTask).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Fix the tap", categoryId: 1 }),
    );
    expect(await screen.findByText("Added “Fix the tap”")).toBeInTheDocument();
    expect(visibleTitles()).toContain("Fix the tap");
  });

  it("asks for a title before a quick add", async () => {
    const { user } = await renderApp(<TasksView />, WORKSPACE);

    await user.type(screen.getByLabelText("Add a task"), "{Enter}");

    expect(screen.getByText("Type a task first, then press Enter.")).toBeInTheDocument();
    expect(tasks.createTask).not.toHaveBeenCalled();
  });

  it("completes a task and undoes it from the message", async () => {
    tasks.toggleTask.mockResolvedValue({
      ...RENT,
      status: "COMPLETED",
      completedAt: decemberAt(5),
    });
    tasks.updateTask.mockResolvedValue(RENT);
    const { user } = await renderApp(<TasksView />, WORKSPACE);

    await user.click(screen.getByRole("checkbox", { name: "Done: Pay rent" }));

    await screen.findByText("Completed “Pay rent”");
    expect(visibleTitles()).toEqual(["Buy milk", "Write report"]);

    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(tasks.updateTask).toHaveBeenCalledWith(1, { status: "PENDING" });
    await waitFor(() => expect(visibleTitles()).toContain("Pay rent"));
  });

  describe("when a ticked task leaves the list", () => {
    it("moves keyboard focus to the task that takes its place", async () => {
      tasks.toggleTask.mockResolvedValue({
        ...RENT,
        status: "COMPLETED",
        completedAt: decemberAt(5),
      });
      const { user } = await renderApp(<TasksView />, WORKSPACE);

      await user.click(screen.getByRole("checkbox", { name: "Done: Pay rent" }));

      await screen.findByText("Completed “Pay rent”");
      expect(screen.getByRole("checkbox", { name: "Done: Buy milk" })).toHaveFocus();
    });

    it("moves keyboard focus up to the new last task when the last one goes", async () => {
      window.history.replaceState(null, "", "/tasks?sort=due");
      tasks.toggleTask.mockResolvedValue({
        ...REPORT,
        status: "COMPLETED",
        completedAt: decemberAt(5),
      });
      const { user } = await renderApp(<TasksView />, WORKSPACE);

      await user.click(screen.getByRole("checkbox", { name: "Done: Write report" }));

      await screen.findByText("Completed “Write report”");
      expect(screen.getByRole("checkbox", { name: "Done: Buy milk" })).toHaveFocus();
    });

    it("never takes focus from somewhere the user has moved on to", async () => {
      const { user } = await renderApp(<TasksView />, WORKSPACE);

      await user.click(screen.getByRole("button", { name: "Pay rent" }));
      await user.keyboard("{Escape}");
      const search = screen.getByRole("searchbox", { name: "Search tasks" });
      await user.type(search, "milk");

      expect(visibleTitles()).toEqual(["Buy milk"]);
      expect(search).toHaveFocus();
    });
  });

  it("deletes a task after confirmation and can restore it", async () => {
    tasks.deleteTask.mockResolvedValue(MILK);
    tasks.restoreTask.mockResolvedValue(MILK);
    const { user } = await renderApp(<TasksView />, WORKSPACE);

    await user.click(screen.getByRole("button", { name: "Delete “Buy milk”" }));
    const dialog = screen.getByRole("dialog", { name: "Delete this task?" });
    await user.click(within(dialog).getByRole("button", { name: "Delete task" }));

    expect(tasks.deleteTask).toHaveBeenCalledWith(2);
    await screen.findByText("Deleted “Buy milk”");
    expect(visibleTitles()).not.toContain("Buy milk");

    await user.click(screen.getByRole("button", { name: "Undo" }));
    await screen.findByText("Restored “Buy milk”");
    expect(visibleTitles()).toContain("Buy milk");
  });

  it("keeps a task when deletion is cancelled", async () => {
    const { user } = await renderApp(<TasksView />, WORKSPACE);

    await user.click(screen.getByRole("button", { name: "Delete “Buy milk”" }));
    await user.click(screen.getByRole("button", { name: "Keep task" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(tasks.deleteTask).not.toHaveBeenCalled();
  });

  it("moves a task down with its button and saves the new order", async () => {
    tasks.reorderTasks.mockImplementation(async (ids) =>
      ids.map((id, position) => ({
        ...(WORKSPACE.tasks.find((task) => task.id === id) ?? RENT),
        position,
      })),
    );
    const { user } = await renderApp(<TasksView />, WORKSPACE);

    await user.click(screen.getByRole("button", { name: "Move “Pay rent” down" }));

    expect(tasks.reorderTasks).toHaveBeenCalledWith([2, 1, 3, 4]);
    expect(visibleTitles()).toEqual(["Buy milk", "Pay rent", "Write report"]);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Move “Pay rent” down" })).toHaveFocus(),
    );
  });

  it("puts the order back and explains when saving it fails", async () => {
    tasks.reorderTasks.mockRejectedValue(new Error("Server unavailable"));
    const { user } = await renderApp(<TasksView />, WORKSPACE);

    await user.click(screen.getByRole("button", { name: "Move “Write report” up" }));

    expect(await screen.findByText("Server unavailable")).toBeInTheDocument();
    expect(visibleTitles()).toEqual(["Pay rent", "Buy milk", "Write report"]);
  });

  it("offers to add the first task when there are none", async () => {
    const { user } = await renderApp(<TasksView />);

    expect(screen.getByText("No tasks yet")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add a task" }));

    expect(screen.getByRole("dialog", { name: "New task" })).toBeInTheDocument();
  });

  it("shows an error with a retry when the tasks cannot load", async () => {
    vi.mocked(fetchWorkspace).mockRejectedValueOnce(new Error("Network down"));
    const { user } = await renderApp(<TasksView />, WORKSPACE);

    expect(await screen.findByText("Network down")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Pay rent")).toBeInTheDocument();
  });
});
