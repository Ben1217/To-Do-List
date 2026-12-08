import { act, render, type RenderResult } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement, ReactNode } from "react";
import { vi } from "vitest";
import { TaskUIProvider } from "@/components/tasks/TaskUIProvider";
import { ToastProvider } from "@/components/ui/Toasts";
import { fetchWorkspace, type Workspace } from "@/lib/api/workspace";
import { WorkspaceProvider } from "@/state/WorkspaceProvider";

/**
 * Helpers for rendering pages and components inside the app's providers.
 * Test files that use them must mock "@/lib/api/workspace" (and the other
 * API modules they exercise) with vi.mock, which only works in test files.
 */

/** "Today" in these tests: Saturday 5 December 2026. */
export const TODAY = "2026-12-05";

export const EMPTY_WORKSPACE: Workspace = {
  tasks: [],
  categories: [],
  templates: [],
};

/** Pins the clock to 10:00 on 5 December 2026, faking only Date so timers and promises run normally. */
export function pinToday(): void {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 5, 10));
}

export interface RenderedApp extends RenderResult {
  readonly user: ReturnType<typeof userEvent.setup>;
}

function AppProviders({ children }: { readonly children: ReactNode }) {
  return (
    <ToastProvider>
      <WorkspaceProvider>
        <TaskUIProvider>{children}</TaskUIProvider>
      </WorkspaceProvider>
    </ToastProvider>
  );
}

/**
 * Renders `ui` inside the toast, workspace and task dialog providers, once the workspace
 * has loaded. `rerender` keeps the providers and their state.
 */
export async function renderApp(
  ui: ReactElement,
  workspace: Workspace = EMPTY_WORKSPACE,
): Promise<RenderedApp> {
  vi.mocked(fetchWorkspace).mockResolvedValue(workspace);
  const user = userEvent.setup();
  const view = render(ui, { wrapper: AppProviders });
  await act(async () => {
    await Promise.resolve();
  });
  return { ...view, user };
}
