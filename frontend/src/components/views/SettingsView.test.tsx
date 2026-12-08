import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as templatesApi from "@/lib/api/templates";
import type { Workspace } from "@/lib/api/workspace";
import { makeTemplate } from "@/test/factories";
import { pinToday, renderApp } from "@/test/render-app";
import { SettingsView } from "./SettingsView";

vi.mock("@/lib/api/workspace");
vi.mock("@/lib/api/tasks");
vi.mock("@/lib/api/categories");
vi.mock("@/lib/api/templates");

const templates = vi.mocked(templatesApi);

const WEEKLY = makeTemplate({
  id: 5,
  name: "Weekly review",
  title: "Review the week",
  priority: "HIGH",
  subtasks: ["Inbox", "Calendar"],
});
const WORKSPACE: Workspace = { tasks: [], categories: [], templates: [WEEKLY] };

function storedPreferences(): unknown {
  return JSON.parse(localStorage.getItem("todo.preferences") ?? "null");
}

describe("SettingsView", () => {
  beforeEach(() => {
    pinToday();
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it("saves the theme and date format in this browser", async () => {
    const { user } = await renderApp(<SettingsView />, WORKSPACE);

    expect(screen.getByRole("radio", { name: "Device" })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: "Dark" }));
    await user.click(screen.getByRole("radio", { name: "Year first · 2026-12-05" }));

    expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked();
    expect(storedPreferences()).toEqual(
      expect.objectContaining({ theme: "dark", dateFormat: "iso" }),
    );
  });

  it("shows example dates for each format", async () => {
    await renderApp(<SettingsView />, WORKSPACE);

    expect(screen.getByRole("radio", { name: "Day first · 5 Dec" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Month first · Dec 5" })).toBeInTheDocument();
  });

  it("turns keyboard shortcuts off and on", async () => {
    const { user } = await renderApp(<SettingsView />, WORKSPACE);
    const toggle = screen.getByRole("switch", { name: "Use single-key keyboard shortcuts" });

    expect(toggle).toBeChecked();
    expect(screen.getByText("Add a new task")).toBeInTheDocument();
    await user.click(toggle);

    expect(toggle).not.toBeChecked();
    expect(screen.queryByText("Add a new task")).not.toBeInTheDocument();
    expect(storedPreferences()).toEqual(expect.objectContaining({ shortcuts: false }));
  });

  it("summarises templates and deletes one after confirmation", async () => {
    templates.deleteTemplate.mockResolvedValue(WEEKLY);
    const { user } = await renderApp(<SettingsView />, WORKSPACE);

    expect(
      screen.getByText("“Review the week” · High priority · 2 steps"),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete template “Weekly review”" }));
    const dialog = within(screen.getByRole("dialog", { name: "Delete this template?" }));
    await user.click(dialog.getByRole("button", { name: "Delete template" }));

    expect(templates.deleteTemplate).toHaveBeenCalledWith(5);
    expect(await screen.findByText("No templates yet")).toBeInTheDocument();
  });

  it("keeps the confirmation open when deleting a template fails", async () => {
    templates.deleteTemplate.mockRejectedValue(new Error("Server unavailable"));
    const { user } = await renderApp(<SettingsView />, WORKSPACE);

    await user.click(screen.getByRole("button", { name: "Delete template “Weekly review”" }));
    const dialog = within(screen.getByRole("dialog", { name: "Delete this template?" }));
    await user.click(dialog.getByRole("button", { name: "Delete template" }));

    expect(await dialog.findByRole("alert")).toHaveTextContent("Server unavailable");
    await user.click(dialog.getByRole("button", { name: "Keep template" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
