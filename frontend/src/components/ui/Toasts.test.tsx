import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  TOAST_DURATION_MS,
  ToastProvider,
  useToast,
  type ToastInput,
} from "./Toasts";

function ShowButton({ toasts }: { readonly toasts: readonly ToastInput[] }) {
  const show = useToast();
  return (
    <button type="button" onClick={() => toasts.forEach((toast) => show(toast))}>
      Show
    </button>
  );
}

function renderToasts(toasts: readonly ToastInput[]) {
  render(
    <ToastProvider>
      <ShowButton toasts={toasts} />
      <label>
        Notes
        <input />
      </label>
      <label>
        <input type="checkbox" />
        Done
      </label>
    </ToastProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Show" }));
}

const notifications = () => screen.getByRole("status");
const errors = () => screen.getByRole("alert");

afterEach(() => {
  vi.useRealTimers();
});

describe("ToastProvider", () => {
  it("hides a confirmation after a while but keeps an error until dismissed", () => {
    vi.useFakeTimers();
    renderToasts([{ message: "Saved" }, { message: "Offline", tone: "error" }]);
    expect(notifications()).toHaveTextContent("Saved");

    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_MS);
    });

    expect(notifications()).toBeEmptyDOMElement();
    expect(errors()).toHaveTextContent("Offline");
  });

  it("never lets newer confirmations push an error off the screen", () => {
    renderToasts([
      { message: "Offline", tone: "error" },
      { message: "Added one" },
      { message: "Added two" },
      { message: "Added three" },
      { message: "Added four" },
    ]);

    expect(errors()).toHaveTextContent("Offline");
    expect(within(notifications()).getAllByRole("listitem")).toHaveLength(3);
    expect(notifications()).not.toHaveTextContent("Added one");
  });

  describe("while the user is on a message", () => {
    const toastWith = (text: string): HTMLElement => {
      const toast = screen.getByText(text).closest("li");
      if (toast === null) {
        throw new Error(`No message says “${text}”.`);
      }
      return toast;
    };

    it("keeps it open while the pointer is on it", () => {
      vi.useFakeTimers();
      renderToasts([{ message: "Saved" }]);
      const toast = toastWith("Saved");

      fireEvent.mouseEnter(toast);
      act(() => {
        vi.advanceTimersByTime(TOAST_DURATION_MS * 2);
      });
      expect(notifications()).toHaveTextContent("Saved");

      fireEvent.mouseLeave(toast);
      act(() => {
        vi.advanceTimersByTime(TOAST_DURATION_MS);
      });
      expect(notifications()).toBeEmptyDOMElement();
    });

    it("keeps it open while focus is in it, even after the pointer passes over it", () => {
      vi.useFakeTimers();
      renderToasts([{ message: "Saved" }]);
      const toast = toastWith("Saved");

      act(() => {
        within(toast).getByRole("button", { name: "Dismiss notification" }).focus();
      });
      fireEvent.mouseEnter(toast);
      fireEvent.mouseLeave(toast);
      act(() => {
        vi.advanceTimersByTime(TOAST_DURATION_MS * 2);
      });

      expect(notifications()).toHaveTextContent("Saved");
    });

    it("closes it as usual once focus moves on", () => {
      vi.useFakeTimers();
      renderToasts([{ message: "Saved" }]);
      const toast = toastWith("Saved");

      act(() => {
        within(toast).getByRole("button", { name: "Dismiss notification" }).focus();
      });
      act(() => {
        screen.getByLabelText("Notes").focus();
      });
      act(() => {
        vi.advanceTimersByTime(TOAST_DURATION_MS);
      });

      expect(notifications()).toBeEmptyDOMElement();
    });
  });

  it("closes a message with its Undo or Dismiss button", async () => {
    const undo = vi.fn();
    renderToasts([{ message: "Deleted “Milk”", undo }, { message: "Saved" }]);

    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    await userEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));

    expect(undo).toHaveBeenCalledOnce();
    expect(notifications()).toBeEmptyDOMElement();
  });

  describe("Ctrl+Z", () => {
    it("undoes the newest change that offers Undo, then the one before it", async () => {
      const first = vi.fn();
      const second = vi.fn();
      renderToasts([
        { message: "Completed “Milk”", undo: first },
        { message: "Deleted “Bread”", undo: second },
        { message: "Changes saved" },
      ]);

      await userEvent.keyboard("{Control>}z{/Control}");
      expect(second).toHaveBeenCalledOnce();
      expect(first).not.toHaveBeenCalled();
      expect(notifications()).not.toHaveTextContent("Deleted “Bread”");

      await userEvent.keyboard("{Meta>}z{/Meta}");
      expect(first).toHaveBeenCalledOnce();
      expect(notifications()).toHaveTextContent("Changes saved");
    });

    it("tells assistive technology about the shortcut", () => {
      renderToasts([{ message: "Deleted “Bread”", undo: vi.fn() }]);

      expect(screen.getByRole("button", { name: "Undo" })).toHaveAttribute(
        "aria-keyshortcuts",
        "Control+Z Meta+Z",
      );
    });

    it("leaves Ctrl+Z to a text field being typed in", async () => {
      const undo = vi.fn();
      renderToasts([{ message: "Deleted “Bread”", undo }]);

      await userEvent.click(screen.getByRole("textbox", { name: "Notes" }));
      await userEvent.keyboard("{Control>}z{/Control}");

      expect(undo).not.toHaveBeenCalled();
    });

    it("still works right after a task's checkbox is ticked", async () => {
      const undo = vi.fn();
      renderToasts([{ message: "Completed “Bread”", undo }]);

      await userEvent.click(screen.getByRole("checkbox", { name: "Done" }));
      await userEvent.keyboard("{Control>}z{/Control}");

      expect(undo).toHaveBeenCalledOnce();
    });

    it("does nothing while a dialog is open or with Shift held", async () => {
      const undo = vi.fn();
      renderToasts([{ message: "Deleted “Bread”", undo }]);

      await userEvent.keyboard("{Control>}{Shift>}z{/Shift}{/Control}");
      const dialog = document.createElement("dialog");
      dialog.open = true;
      document.body.append(dialog);
      await userEvent.keyboard("{Control>}z{/Control}");
      dialog.remove();

      expect(undo).not.toHaveBeenCalled();
    });
  });
});
