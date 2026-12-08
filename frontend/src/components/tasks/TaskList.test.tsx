import { act, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Task } from "@/lib/types";
import { makeTask } from "@/test/factories";
import { renderApp, TODAY } from "@/test/render-app";
import { TaskList } from "./TaskList";

vi.mock("@/lib/api/workspace");
vi.mock("@/lib/api/tasks");
vi.mock("@/lib/api/categories");
vi.mock("@/lib/api/templates");

const RENT = makeTask({ id: 1, title: "Pay rent", position: 0 });
const MILK = makeTask({ id: 2, title: "Buy milk", position: 1 });

const listOf = (tasks: readonly Task[]) => (
  <TaskList tasks={tasks} today={TODAY} label="Tasks" />
);

/** Lets the list finish anything it does after focus moves. */
const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

describe("TaskList, when the focused task leaves it", () => {
  it("moves focus to the task that takes its place", async () => {
    const view = await renderApp(listOf([RENT, MILK]));
    act(() => screen.getByRole("checkbox", { name: "Done: Pay rent" }).focus());

    view.rerender(listOf([MILK]));
    await settle();

    expect(screen.getByRole("checkbox", { name: "Done: Buy milk" })).toHaveFocus();
  });

  it("leaves focus alone when the user had already clicked away from the list", async () => {
    const view = await renderApp(listOf([RENT, MILK]));
    act(() => screen.getByRole("checkbox", { name: "Done: Pay rent" }).focus());

    await view.user.click(document.body);
    await settle();
    view.rerender(listOf([MILK]));
    await settle();

    expect(document.body).toHaveFocus();
  });
});
