"use client";

import { Sun } from "lucide-react";
import {
  PageHeader,
  Section,
  Stack,
  WorkspaceView,
  type ReadyWorkspace,
} from "@/components/shell/PageParts";
import { QuickAdd } from "@/components/tasks/QuickAdd";
import { TaskList } from "@/components/tasks/TaskList";
import { EmptyState, ProgressBar } from "@/components/ui/States";
import { formatLongDate } from "@/lib/dates";
import { dailyProgress, groupToday } from "@/lib/task-views";
import { usePreferences } from "@/lib/use-preferences";
import { useToday } from "@/lib/use-today";
import styles from "./views.module.css";

function TodayContent({ tasks, today }: ReadyWorkspace) {
  const { overdue, dueToday, completedToday } = groupToday(tasks, today);
  const progress = dailyProgress(tasks, today);

  return (
    <Stack>
      <div className={styles.tasksPanel}>
        <QuickAdd defaults={{ dueDate: today }} hints={["Due today"]} />
        {progress.total > 0 ? (
          <div className={styles.inlineProgress}>
            <ProgressBar label="Today’s progress" percent={progress.percent} />
            <span>
              {progress.done} of {progress.total} done
            </span>
          </div>
        ) : null}
      </div>
      {overdue.length > 0 ? (
        <Section title="Overdue" count={overdue.length} tone="danger">
          <TaskList tasks={overdue} today={today} label="Overdue tasks" />
        </Section>
      ) : null}
      {dueToday.length > 0 ? (
        <Section title="Due today" count={dueToday.length}>
          <TaskList tasks={dueToday} today={today} label="Tasks due today" />
        </Section>
      ) : null}
      {overdue.length === 0 && dueToday.length === 0 ? (
        <EmptyState
          icon={<Sun size={28} />}
          title={
            completedToday.length > 0
              ? "All done for today"
              : "Nothing due today"
          }
        >
          {completedToday.length > 0
            ? "Every task due today is finished. Nice work."
            : "Add a task above to plan your day."}
        </EmptyState>
      ) : null}
      {completedToday.length > 0 ? (
        <Section title="Completed today" count={completedToday.length}>
          <TaskList
            tasks={completedToday}
            today={today}
            label="Tasks completed today"
          />
        </Section>
      ) : null}
    </Stack>
  );
}

export function TodayView() {
  const today = useToday();
  const [{ dateFormat }] = usePreferences();

  return (
    <>
      <PageHeader
        title="Today"
        description={today ? formatLongDate(today, dateFormat) : " "}
      />
      <WorkspaceView>
        {(workspace) => <TodayContent {...workspace} />}
      </WorkspaceView>
    </>
  );
}
