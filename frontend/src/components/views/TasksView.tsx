"use client";

import { ListPlus, SearchX } from "lucide-react";
import { Suspense, useEffect, useRef } from "react";
import {
  PageHeader,
  WorkspaceView,
  type ReadyWorkspace,
} from "@/components/shell/PageParts";
import { takeSearchFocusRequest } from "@/components/shell/shortcuts";
import { QuickAdd } from "@/components/tasks/QuickAdd";
import { SortableTaskList, TaskList } from "@/components/tasks/TaskList";
import { TaskFiltersBar } from "@/components/tasks/TaskFiltersBar";
import { useTaskUI } from "@/components/tasks/TaskUIProvider";
import { Button } from "@/components/ui/Button";
import { EmptyState, ListSkeleton } from "@/components/ui/States";
import { moveWithin } from "@/lib/reorder";
import {
  applyFilters,
  DEFAULT_FILTERS,
  withKnownCategory,
  type TaskFilters,
} from "@/lib/task-filters";
import type { TaskDraft } from "@/lib/task-input";
import { byPosition, sortTasks } from "@/lib/task-views";
import { PRIORITY_LABELS, type Category } from "@/lib/types";
import { useUrlFilters } from "@/lib/use-url-filters";
import { useWorkspaceActions } from "@/state/WorkspaceProvider";
import styles from "./views.module.css";

/** What a task added here starts with, so it shows up under the current filters. */
function quickAddDefaults(
  filters: TaskFilters,
  categories: readonly Category[],
): { defaults: Partial<TaskDraft>; hints: string[] } {
  const category =
    typeof filters.category === "number"
      ? categories.find((item) => item.id === filters.category)
      : undefined;
  const priority = filters.priority === "any" ? undefined : filters.priority;

  return {
    defaults: {
      ...(category ? { categoryId: String(category.id) } : {}),
      ...(priority ? { priority } : {}),
    },
    hints: [
      ...(category ? [category.name] : []),
      ...(priority ? [`${PRIORITY_LABELS[priority]} priority`] : []),
    ],
  };
}

function NoResults({ onClear }: { readonly onClear: () => void }) {
  return (
    <EmptyState
      icon={<SearchX size={28} />}
      title="No tasks match"
      action={<Button onClick={onClear}>Clear filters</Button>}
    >
      Try another search, or clear the filters to see every task.
    </EmptyState>
  );
}

function NoTasks() {
  const { openNewTask } = useTaskUI();

  return (
    <EmptyState
      icon={<ListPlus size={28} />}
      title="No tasks yet"
      action={
        <Button variant="primary" onClick={() => openNewTask()}>
          Add a task
        </Button>
      }
    >
      Add what you need to do, and tick tasks off as you go.
    </EmptyState>
  );
}

/** The filtered list, with its filters kept in the URL. */
function TasksPanel({ tasks, categories, today }: ReadyWorkspace) {
  const { reorderTasks } = useWorkspaceActions();
  const searchRef = useRef<HTMLInputElement>(null);
  const [urlFilters, changeFilters] = useUrlFilters();
  const filters = withKnownCategory(urlFilters, categories);

  useEffect(() => {
    if (takeSearchFocusRequest()) {
      searchRef.current?.focus();
    }
  }, []);

  const visible = applyFilters(tasks, filters, today);
  const { defaults, hints } = quickAddDefaults(filters, categories);
  const clear = () => changeFilters({ ...DEFAULT_FILTERS, sort: filters.sort });

  function move(from: number, to: number): void {
    const all = sortTasks(tasks, byPosition).map((task) => task.id);
    const ids = moveWithin(all, visible.map((task) => task.id), from, to);
    void reorderTasks(tasks, ids);
  }

  return (
    <div className={styles.tasksPanel}>
      <QuickAdd defaults={defaults} hints={hints} />
      <TaskFiltersBar
        filters={filters}
        categories={categories}
        onChange={changeFilters}
        searchRef={searchRef}
      />
      <p className={styles.resultCount}>
        <span role="status">
          {visible.length === 1 ? "1 task" : `${visible.length} tasks`}
        </span>
        {filters.sort === "manual" && visible.length > 1 ? (
          <span> · drag a handle or use the arrows to reorder</span>
        ) : null}
      </p>
      {visible.length === 0 ? (
        tasks.length === 0 ? (
          <NoTasks />
        ) : (
          <NoResults onClear={clear} />
        )
      ) : filters.sort === "manual" ? (
        <SortableTaskList
          tasks={visible}
          today={today}
          label="Tasks"
          onMove={move}
        />
      ) : (
        <TaskList tasks={visible} today={today} label="Tasks" />
      )}
    </div>
  );
}

export function TasksView() {
  return (
    <>
      <PageHeader
        title="My Tasks"
        description="Everything on your list. Search, filter, sort and reorder."
      />
      <WorkspaceView skeletonRows={6}>
        {(workspace) => (
          <Suspense fallback={<ListSkeleton rows={6} />}>
            <TasksPanel {...workspace} />
          </Suspense>
        )}
      </WorkspaceView>
    </>
  );
}
