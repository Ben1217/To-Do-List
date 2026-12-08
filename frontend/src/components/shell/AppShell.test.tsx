import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Workspace } from "@/lib/api/workspace";
import { makeTask } from "@/test/factories";
import { pinToday, renderApp } from "@/test/render-app";
import { SEARCH_INPUT_ID } from "@/components/tasks/TaskFiltersBar";
import { AppShell } from "./AppShell";
import { takeSearchFocusRequest } from "./shortcuts";

vi.mock("@/lib/api/workspace");
vi.mock("@/lib/api/tasks");
vi.mock("@/lib/api/categories");
vi.mock("@/lib/api/templates");

const navigation = vi.hoisted(() => ({ pathname: "/", push: vi.fn() }));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ push: navigation.push }),
  useSearchParams: () => new URLSearchParams(),
}));

const WORKSPACE: Workspace = {
  tasks: [
    makeTask({ id: 1, title: "Pay rent", dueDate: "2026-12-03" }),
    makeTask({ id: 2, title: "Buy milk", dueDate: "2026-12-05" }),
    makeTask({ id: 3, title: "Call mum", dueDate: "2026-12-06" }),
  ],
  categories: [],
  templates: [],
};

function renderShell(children = <p>Page content</p>) {
  return renderApp(<AppShell>{children}</AppShell>, WORKSPACE);
}

function sidebar() {
  return within(screen.getAllByRole("navigation", { name: "Main" })[0]);
}

describe("AppShell", () => {
  beforeEach(() => {
    pinToday();
    localStorage.clear();
    navigation.pathname = "/";
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
    takeSearchFocusRequest();
  });

  it("frames the page with a skip link and the main navigation", async () => {
    navigation.pathname = "/today";
    await renderShell();

    expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveAttribute(
      "href",
      "#main-content",
    );
    expect(screen.getByRole("main")).toHaveTextContent("Page content");
    expect(sidebar().getByRole("link", { name: /^Today/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(sidebar().getByRole("link", { name: /^Dashboard/ })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("counts tasks in each view and flags overdue ones", async () => {
    await renderShell();

    expect(sidebar().getByRole("link", { name: /^My Tasks/ })).toHaveTextContent("3");
    expect(sidebar().getByRole("link", { name: /^Upcoming/ })).toHaveTextContent("1");
    expect(sidebar().getByRole("link", { name: /^Today/ })).toHaveAccessibleName(
      /2\s*tasks, 1 overdue/,
    );
  });

  it("opens a new task from the Add task button", async () => {
    const { user } = await renderShell();

    await user.click(screen.getAllByRole("button", { name: "Add task" })[0]);

    expect(screen.getByRole("dialog", { name: "New task" })).toBeInTheDocument();
  });

  it("opens and closes the menu on small screens", async () => {
    const { user } = await renderShell();

    await user.click(screen.getByRole("button", { name: "Open menu" }));
    const menu = screen.getByRole("dialog", { name: "Menu" });
    expect(within(menu).getByRole("link", { name: /^Settings/ })).toBeInTheDocument();

    fireEvent.click(within(menu).getByRole("link", { name: /^Settings/ }), {
      ctrlKey: true,
    });
    expect(screen.queryByRole("dialog", { name: "Menu" })).not.toBeInTheDocument();
  });

  it("applies the saved theme to the page", async () => {
    localStorage.setItem(
      "todo.preferences",
      JSON.stringify({ theme: "dark", dateFormat: "dmy", shortcuts: true }),
    );

    await renderShell();

    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  });

  describe("keyboard shortcuts", () => {
    it("opens a new task with N and the help with ?", async () => {
      const { user } = await renderShell();

      await user.keyboard("n");
      expect(screen.getByRole("dialog", { name: "New task" })).toBeInTheDocument();

      await user.keyboard("?");
      expect(screen.queryByRole("dialog", { name: "Keyboard shortcuts" })).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Cancel" }));
      await user.keyboard("?");
      const help = screen.getByRole("dialog", { name: "Keyboard shortcuts" });
      expect(within(help).getByText("Search your tasks")).toBeInTheDocument();
    });

    it("ignores keys typed into a field or pressed with a modifier", async () => {
      const { user } = await renderShell(<input aria-label="Notes" />);

      await user.type(screen.getByLabelText("Notes"), "n");
      await user.click(screen.getByRole("main"));
      await user.keyboard("{Control>}n{/Control}");

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("goes to My Tasks to search from another page", async () => {
      navigation.pathname = "/today";
      const { user } = await renderShell();

      await user.keyboard("/");

      expect(navigation.push).toHaveBeenCalledWith("/tasks");
      expect(takeSearchFocusRequest()).toBe(true);
    });

    it("focuses the search box on My Tasks", async () => {
      navigation.pathname = "/tasks";
      const { user } = await renderShell(
        <input id={SEARCH_INPUT_ID} aria-label="Search tasks" />,
      );

      await user.keyboard("/");

      expect(screen.getByLabelText("Search tasks")).toHaveFocus();
      expect(navigation.push).not.toHaveBeenCalled();
    });

    it("does nothing when turned off in Settings", async () => {
      localStorage.setItem(
        "todo.preferences",
        JSON.stringify({ theme: "system", dateFormat: "dmy", shortcuts: false }),
      );
      const { user } = await renderShell();

      await user.keyboard("n");

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.queryByText(/for keyboard shortcuts/)).not.toBeInTheDocument();
    });
  });
});
