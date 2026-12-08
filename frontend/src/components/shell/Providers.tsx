"use client";

import type { ReactNode } from "react";
import { TaskUIProvider } from "@/components/tasks/TaskUIProvider";
import { ToastProvider } from "@/components/ui/Toasts";
import { WorkspaceProvider } from "@/state/WorkspaceProvider";

/** The app-wide state: messages, the loaded workspace, and the task dialogs. */
export function Providers({ children }: { readonly children: ReactNode }) {
  return (
    <ToastProvider>
      <WorkspaceProvider>
        <TaskUIProvider>{children}</TaskUIProvider>
      </WorkspaceProvider>
    </ToastProvider>
  );
}
