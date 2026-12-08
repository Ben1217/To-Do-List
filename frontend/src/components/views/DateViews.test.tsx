import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as tasksApi from "@/lib/api/tasks";
import type { Workspace } from "@/lib/api/workspace";
import { decemberAt, makeTask } from "@/test/factories";
import { pinToday, renderApp } from "@/test/render-app";
import { CompletedView } from "./CompletedView";
import { DashboardView } from "./DashboardView";
import { TodayView } from "./TodayView";
import { UpcomingView } from "./UpcomingView";

vi.mock("@/lib/api/workspace");
vi.mock("@/lib/api/tasks");
vi.mock("@/lib/api/categories");
vi.mock("@/lib/api/templates");

const tasks = vi.mocked(tasksApi);

const RENT = makeTask({ id: 1, title: "Pay rent", dueDate: "2026-12-03" });
const MILK = makeTask({ id: 2, title: "Buy milk", dueDate: "2026-12-05" });
const PLANTS = makeTask({
  id: 3,
  title: "Water plants",
  status: "COMPLETED",
  dueDate: "2026-12-05",
  completedAt: decemberAt(5, 9),
});
const MUM = makeTask({ id: 4, title: "Call mum", dueDate: "2026-12-06" });
const DENTIST = makeTask({ id: 5, title: "Dentist", dueDate: "2026-12-10" });
const PASSPORT = makeTask({ id: 6, title: "Renew passport", dueDate: "2026-12-20" });
const CHORE = makeTask({
  id: 7,
  title: "Old chore",
  status: "COMPLETED",
  completedAt: decemberAt(4),
});
const TAXES = makeTask({
  id: 8,
  title: "Tax return",
  status: "COMPLETED",
  completedAt: decemberAt(1),
});
const WORKSPACE: Workspace = {
  tasks: [RENT, MILK, PLANTS, MUM, DENTIST, PASSPORT, CHORE, TAXES],
  categories: [],
  templates: [],
};

function titlesIn(listName: string): string[] {
  const list = screen.getByRole("list", { name: listName });
  return within(list)
    .getAllByRole("button", { name: /^(?!Delete)/ })
    .map((button) => button.textContent ?? "");
}

describe("date views", () => {
  beforeEach(() => {
    pinToday();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("DashboardView", () => {
    it("greets the user and summarises the day", async () => {
      await renderApp(<DashboardView />, WORKSPACE);

      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Good morning");
      expect(screen.getByText("Saturday 5 December")).toBeInTheDocument();
      expect(screen.getByText("1 of 3 done · 33%")).toBeInTheDocument();
      expect(screen.getByRole("progressbar", { name: "Today’s progress" })).toHaveAttribute(
        "aria-valuenow",
        "33",
      );
      expect(screen.getByRole("link", { name: /To do/ })).toHaveTextContent("5");
      expect(screen.getByRole("link", { name: /Overdue/ })).toHaveAttribute(
        "href",
        "/tasks?due=overdue",
      );
      expect(screen.getByRole("link", { name: /Completed/ })).toHaveTextContent("3");
    });

    it("lists what needs doing today and this week", async () => {
      await renderApp(<DashboardView />, WORKSPACE);

      expect(titlesIn("Focus for today")).toEqual(["Pay rent", "Buy milk"]);
      expect(titlesIn("Coming up this week")).toEqual(["Call mum", "Dentist"]);
    });

    it("welcomes a new user with a way to add the first task", async () => {
      const { user } = await renderApp(<DashboardView />);

      expect(screen.getByText("Welcome! Let’s add your first task")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Add your first task" }));

      expect(screen.getByRole("dialog", { name: "New task" })).toBeInTheDocument();
    });

    it("says when nothing is due", async () => {
      await renderApp(<DashboardView />, { ...WORKSPACE, tasks: [PASSPORT] });

      expect(screen.getByText("Nothing due today")).toBeInTheDocument();
      expect(screen.getByText(/Nothing due today\. Enjoy/)).toBeInTheDocument();
      expect(screen.getByText("Nothing due in the next seven days.")).toBeInTheDocument();
    });
  });

  describe("TodayView", () => {
    it("splits today into overdue, due and done", async () => {
      await renderApp(<TodayView />, WORKSPACE);

      expect(titlesIn("Overdue tasks")).toEqual(["Pay rent"]);
      expect(titlesIn("Tasks due today")).toEqual(["Buy milk"]);
      expect(titlesIn("Tasks completed today")).toEqual(["Water plants"]);
      expect(screen.getByText("1 of 3 done")).toBeInTheDocument();
    });

    it("adds quick tasks for today", async () => {
      tasks.createTask.mockImplementation(async (input) =>
        makeTask({ ...input, id: 9, subtasks: [] }),
      );
      const { user } = await renderApp(<TodayView />, WORKSPACE);

      expect(screen.getByText("Due today", { selector: "span" })).toBeInTheDocument();
      await user.type(screen.getByLabelText("Add a task"), "Book a taxi{Enter}");

      expect(tasks.createTask).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Book a taxi", dueDate: "2026-12-05" }),
      );
    });

    it("celebrates when everything due today is done", async () => {
      await renderApp(<TodayView />, { ...WORKSPACE, tasks: [PLANTS] });

      expect(screen.getByText("All done for today")).toBeInTheDocument();
    });

    it("suggests planning when nothing is due", async () => {
      await renderApp(<TodayView />);

      expect(screen.getByText("Nothing due today")).toBeInTheDocument();
    });
  });

  describe("UpcomingView", () => {
    it("groups future tasks by day, soonest first", async () => {
      await renderApp(<UpcomingView />, WORKSPACE);

      const headings = screen
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent);
      expect(headings).toEqual([
        "Tomorrow · Sunday 6 December, 1 task",
        "Thursday 10 December, 1 task",
        "Sunday 20 December, 1 task",
      ]);
    });

    it("offers to plan a task for tomorrow when nothing is ahead", async () => {
      const { user } = await renderApp(<UpcomingView />);

      expect(screen.getByText("Nothing scheduled ahead")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Plan a task for tomorrow" }));

      const dialog = screen.getByRole("dialog", { name: "New task" });
      expect(within(dialog).getByRole("button", { name: "Tomorrow" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });
  });

  describe("CompletedView", () => {
    it("groups finished tasks by the day they were completed", async () => {
      await renderApp(<CompletedView />, WORKSPACE);

      expect(titlesIn("Completed Today")).toEqual(["Water plants"]);
      expect(titlesIn("Completed Yesterday")).toEqual(["Old chore"]);
      expect(titlesIn("Completed Tuesday 1 December")).toEqual(["Tax return"]);
    });

    it("restores a task when it is unticked", async () => {
      tasks.toggleTask.mockResolvedValue({ ...CHORE, status: "PENDING", completedAt: null });
      const { user } = await renderApp(<CompletedView />, WORKSPACE);

      await user.click(screen.getByRole("checkbox", { name: "Done: Old chore" }));

      expect(tasks.toggleTask).toHaveBeenCalledWith(7);
      expect(await screen.findByText("Marked “Old chore” as not done")).toBeInTheDocument();
      expect(screen.queryByRole("list", { name: "Completed Yesterday" })).not.toBeInTheDocument();
    });

    it("says when nothing has been completed", async () => {
      await renderApp(<CompletedView />);

      expect(screen.getByText("Nothing completed yet")).toBeInTheDocument();
    });
  });
});
