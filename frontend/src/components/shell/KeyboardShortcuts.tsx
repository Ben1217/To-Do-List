"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SEARCH_INPUT_ID } from "@/components/tasks/TaskFiltersBar";
import { useTaskUI } from "@/components/tasks/TaskUIProvider";
import { Modal, ModalBody } from "@/components/ui/Modal";
import { isDialogOpen, isTypingTarget } from "@/lib/keyboard";
import { usePreferences } from "@/lib/use-preferences";
import { requestSearchFocus, ShortcutList } from "./shortcuts";

/** Listens for N, / and ? anywhere in the app, unless turned off in Settings. */
export function KeyboardShortcuts() {
  const [{ shortcuts }] = usePreferences();
  const { openNewTask } = useTaskUI();
  const router = useRouter();
  const pathname = usePathname();
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    if (!shortcuts) {
      return undefined;
    }

    /**
     * Next keeps recently visited pages in the DOM, hidden, so the search box
     * can exist while another page is showing. Focus it only on My Tasks.
     */
    function focusSearch(): void {
      const input = document.getElementById(SEARCH_INPUT_ID);
      if (pathname === "/tasks" && input) {
        input.focus();
        return;
      }
      requestSearchFocus();
      router.push("/tasks");
    }

    function onKeyDown(event: KeyboardEvent): void {
      const ignored =
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        isTypingTarget(event.target) ||
        isDialogOpen();
      const actions: Record<string, () => void> = {
        n: () => openNewTask(),
        N: () => openNewTask(),
        "/": focusSearch,
        "?": () => setHelpOpen(true),
      };
      const action = actions[event.key];
      if (ignored || action === undefined) {
        return;
      }
      event.preventDefault();
      action();
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [shortcuts, openNewTask, router, pathname]);

  if (!helpOpen) {
    return null;
  }

  return (
    <Modal
      title="Keyboard shortcuts"
      description="N, / and ? can be turned off in Settings."
      size="small"
      onClose={() => setHelpOpen(false)}
    >
      <ModalBody>
        <ShortcutList />
      </ModalBody>
    </Modal>
  );
}
