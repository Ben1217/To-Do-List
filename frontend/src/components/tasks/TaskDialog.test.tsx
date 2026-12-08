import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as tasksApi from "@/lib/api/tasks";
import * as templatesApi from "@/lib/api/templates";
import type { Workspace } from "@/lib/api/workspace";
import type { TaskDraft } from "@/lib/task-input";
import type { Task } from "@/lib/types";
import { makeCategory, makeTask, makeTemplate } from "@/test/factories";
import { pinToday, renderApp } from "@/test/render-app";
import { useTaskUI } from "./TaskUIProvider";

vi.mock("@/lib/api/workspace");
vi.mock("@/lib/api/tasks");
vi.mock("@/lib/api/categories");
vi.mock("@/lib/api/templates");

const tasks = vi.mocked(tasksApi);
const templates = vi.mocked(templatesApi);

const WORK = makeCategory({ id: 2, name: "Work" });
const REPORT = makeTask({
  id: 3,
  title: "Write report",
  description: "Quarterly numbers",
  subtasks: [{ id: 30, title: "Gather figures", completed: true }],
});
const WEEKLY = makeTemplate({
  id: 5,
  name: "Weekly review",
  title: "Review the week",
  priority: "HIGH",
  subtasks: ["Clear the inbox"],
});
const WORKSPACE: Workspace = {
  tasks: [REPORT],
  categories: [WORK],
  templates: [],
};

interface OpenerProps {
  readonly taskId?: number;
  readonly defaults?: Partial<TaskDraft>;
}

/** A button that opens the task dialog the way the app's pages do. */
function Opener({ taskId, defaults }: OpenerProps) {
  const { openNewTask, openTask } = useTaskUI();

  return (
    <button
      type="button"
      onClick={() =>
        taskId === undefined ? openNewTask(defaults) : openTask(taskId)
      }
    >
      Open
    </button>
  );
}

async function openDialog(props: OpenerProps = {}, workspace = WORKSPACE) {
  const app = await renderApp(<Opener {...props} />, workspace);
  await app.user.click(screen.getByRole("button", { name: "Open" }));
  const name = props.taskId === undefined ? "New task" : "Task details";
  return { ...app, dialog: screen.getByRole("dialog", { name }) };
}

function withSteps(task: Task, steps: Task["subtasks"]): Task {
  return { ...task, subtasks: steps };
}

describe("TaskDialog", () => {
  beforeEach(() => {
    pinToday();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("creating a task", () => {
    it("focuses the title and asks for one before saving", async () => {
      const { user, dialog } = await openDialog();
      const title = within(dialog).getByLabelText("Title");

      expect(title).toHaveFocus();
      await user.click(within(dialog).getByRole("button", { name: "Add task" }));

      expect(within(dialog).getByText("Give the task a title.")).toBeInTheDocument();
      expect(title).toHaveAttribute("aria-invalid", "true");
      expect(title).toHaveFocus();
      expect(tasks.createTask).not.toHaveBeenCalled();
    });

    it("saves every field and the steps", async () => {
      tasks.createTask.mockImplementation(async (input) =>
        makeTask({ ...input, id: 9, subtasks: [] }),
      );
      const { user, dialog } = await openDialog();
      const inDialog = within(dialog);

      await user.type(inDialog.getByLabelText("Title"), "Pack for the trip");
      await user.type(inDialog.getByLabelText(/Notes/), "Check the weather");
      await user.click(inDialog.getByRole("radio", { name: "High" }));
      await user.click(inDialog.getByRole("button", { name: "Tomorrow" }));
      await user.selectOptions(inDialog.getByLabelText("Category"), "Work");
      await user.type(inDialog.getByLabelText("New step"), "Passport{Enter}");
      await user.type(inDialog.getByLabelText("New step"), "Charger");
      await user.click(inDialog.getByRole("button", { name: "Add step" }));
      await user.type(inDialog.getByLabelText("New step"), "Umbrella{Enter}");
      await user.click(inDialog.getByRole("button", { name: "Remove step “Umbrella”" }));

      expect(inDialog.getByRole("button", { name: "Tomorrow" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await user.click(inDialog.getByRole("button", { name: "Add task" }));

      expect(tasks.createTask).toHaveBeenCalledWith({
        title: "Pack for the trip",
        description: "Check the weather",
        status: "PENDING",
        priority: "HIGH",
        dueDate: "2026-12-06",
        categoryId: 2,
        subtasks: ["Passport", "Charger"],
      });
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      expect(screen.getByText("Added “Pack for the trip”")).toBeInTheDocument();
    });

    it("starts with the defaults it was opened with", async () => {
      const { dialog } = await openDialog({
        defaults: { title: "Call mum", dueDate: "2026-12-05" },
      });

      expect(within(dialog).getByLabelText("Title")).toHaveValue("Call mum");
      expect(within(dialog).getByRole("button", { name: "Today" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });

    it("keeps the dialog open and explains when saving fails", async () => {
      tasks.createTask.mockRejectedValue(new Error("Server unavailable"));
      const { user, dialog } = await openDialog();

      await user.type(within(dialog).getByLabelText("Title"), "Pay rent{Enter}");

      expect(await within(dialog).findByRole("alert")).toHaveTextContent(
        "Server unavailable",
      );
      expect(within(dialog).getByRole("button", { name: "Add task" })).toBeEnabled();
    });

    it("fills the form from a template", async () => {
      tasks.createTask.mockImplementation(async (input) =>
        makeTask({ ...input, id: 9, subtasks: [] }),
      );
      const { user, dialog } = await openDialog({}, {
        ...WORKSPACE,
        templates: [WEEKLY],
      });
      const inDialog = within(dialog);

      await user.selectOptions(
        inDialog.getByLabelText(/Start from a template/),
        "Weekly review",
      );

      expect(inDialog.getByLabelText("Title")).toHaveValue("Review the week");
      expect(inDialog.getByText("Clear the inbox")).toBeInTheDocument();
      await user.click(inDialog.getByRole("button", { name: "Add task" }));
      expect(tasks.createTask).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Review the week",
          priority: "HIGH",
          subtasks: ["Clear the inbox"],
        }),
      );
    });

    it("closes without saving on Cancel", async () => {
      const { user, dialog } = await openDialog();

      await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(tasks.createTask).not.toHaveBeenCalled();
    });
  });

  describe("editing a task", () => {
    it("shows when it was added and sends only the changed fields", async () => {
      tasks.updateTask.mockImplementation(async (_id, changes) => ({
        ...REPORT,
        ...changes,
      }));
      const { user, dialog } = await openDialog({ taskId: 3 });
      const inDialog = within(dialog);

      expect(inDialog.getByText("Added 1 Dec")).toBeInTheDocument();
      await user.clear(inDialog.getByLabelText("Title"));
      await user.type(inDialog.getByLabelText("Title"), "Write the report");
      await user.selectOptions(inDialog.getByLabelText("Status"), "IN_PROGRESS");
      await user.click(inDialog.getByRole("button", { name: "Save changes" }));

      expect(tasks.updateTask).toHaveBeenCalledWith(3, {
        title: "Write the report",
        status: "IN_PROGRESS",
      });
      expect(await screen.findByText("Changes saved")).toBeInTheDocument();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("closes without a request when nothing changed", async () => {
      const { user, dialog } = await openDialog({ taskId: 3 });

      await user.click(within(dialog).getByRole("button", { name: "Save changes" }));

      expect(tasks.updateTask).not.toHaveBeenCalled();
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("saves step changes as soon as they are made", async () => {
      const step = REPORT.subtasks[0];
      tasks.updateSubtask.mockImplementation(async (_id, changes) =>
        withSteps(REPORT, [{ ...step, ...changes }]),
      );
      tasks.addSubtask.mockResolvedValue(
        withSteps(REPORT, [step, { id: 31, title: "Check totals", completed: false }]),
      );
      tasks.deleteSubtask.mockResolvedValue(withSteps(REPORT, []));
      const { user, dialog } = await openDialog({ taskId: 3 });
      const inDialog = within(dialog);

      await user.click(inDialog.getByRole("checkbox", { name: "Done: Gather figures" }));
      expect(tasks.updateSubtask).toHaveBeenCalledWith(30, { completed: false });

      const rename = inDialog.getByLabelText("Rename step “Gather figures”");
      await user.clear(rename);
      await user.type(rename, "Gather the figures{Enter}");
      expect(tasks.updateSubtask).toHaveBeenCalledWith(30, {
        title: "Gather the figures",
      });

      await user.type(inDialog.getByLabelText("New step"), "Check totals{Enter}");
      expect(tasks.addSubtask).toHaveBeenCalledWith(3, "Check totals");
      expect(await inDialog.findByLabelText("Rename step “Check totals”")).toBeInTheDocument();

      await user.click(
        inDialog.getByRole("button", { name: /^Remove step “Gather/ }),
      );
      expect(tasks.deleteSubtask).toHaveBeenCalledWith(30);
      expect(tasks.updateTask).not.toHaveBeenCalled();
    });

    it("puts a step's name back when renaming fails", async () => {
      tasks.updateSubtask.mockRejectedValue(new Error("Name too long"));
      const { user, dialog } = await openDialog({ taskId: 3 });
      const rename = within(dialog).getByLabelText("Rename step “Gather figures”");

      await user.type(rename, " now");
      await user.tab();

      expect(await within(dialog).findByText("Name too long")).toBeInTheDocument();
      expect(rename).toHaveValue("Gather figures");
    });

    it("deletes the task after confirmation", async () => {
      tasks.deleteTask.mockResolvedValue(REPORT);
      const { user, dialog } = await openDialog({ taskId: 3 });

      await user.click(within(dialog).getByRole("button", { name: "Delete" }));
      const confirm = screen.getByRole("dialog", { name: "Delete this task?" });
      await user.click(within(confirm).getByRole("button", { name: "Delete task" }));

      expect(tasks.deleteTask).toHaveBeenCalledWith(3);
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("saves the task as a template with a name", async () => {
      templates.createTemplate.mockImplementation(async (input) =>
        makeTemplate({ ...input, id: 6 }),
      );
      const { user, dialog } = await openDialog({ taskId: 3 });

      await user.click(within(dialog).getByRole("button", { name: "Save as template" }));
      const save = screen.getByRole("dialog", { name: "Save as template" });
      const name = within(save).getByLabelText("Template name");
      expect(name).toHaveValue("Write report");

      await user.clear(name);
      await user.click(within(save).getByRole("button", { name: "Save template" }));
      expect(within(save).getByRole("alert")).toHaveTextContent("Give the template a name.");

      await user.type(name, "Monthly report");
      await user.click(within(save).getByRole("button", { name: "Save template" }));

      expect(templates.createTemplate).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Monthly report",
          title: "Write report",
          subtasks: ["Gather figures"],
        }),
      );
      expect(await screen.findByText("Saved template “Monthly report”")).toBeInTheDocument();
      expect(screen.getByRole("dialog", { name: "Task details" })).toBeInTheDocument();
    });
  });
});
