"use client";

import { ArrowRight, ListPlus } from "lucide-react";
import Link from "next/link";
import {
  PageHeader,
  Section,
  SectionNote,
  Stack,
  WorkspaceView,
  type ReadyWorkspace,
} from "@/components/shell/PageParts";
import { QuickAdd } from "@/components/tasks/QuickAdd";
import { TaskList } from "@/components/tasks/TaskList";
import { useTaskUI } from "@/components/tasks/TaskUIProvider";
import { Button } from "@/components/ui/Button";
import { EmptyState, ProgressBar } from "@/components/ui/States";
import { addDays, formatLongDate } from "@/lib/dates";
import {
  countTasks,
  dailyProgress,
  dueWithin,
  groupToday,
} from "@/lib/task-views";
import { usePreferences } from "@/lib/use-preferences";
import { useGreeting, useToday } from "@/lib/use-today";
import styles from "./views.module.css";

const PREVIEW_LIMIT = 5;

function ViewAll({ href, label }: { readonly href: string; readonly label: string }) {
  return (
    <Link href={href} className={styles.viewAll}>
      {label}
      <ArrowRight size={14} aria-hidden="true" />
    </Link>
  );
}

function ProgressPanel({ tasks, today }: ReadyWorkspace) {
  const progress = dailyProgress(tasks, today);
  const counts = countTasks(tasks, today);
  const stats = [
    { label: "To do", value: counts.open, href: "/tasks" },
    { label: "Due today", value: counts.today - counts.overdue, href: "/today" },
    {
      label: "Overdue",
      value: counts.overdue,
      href: "/tasks?due=overdue",
      urgent: counts.overdue > 0,
    },
    { label: "Completed", value: counts.completed, href: "/completed" },
  ];

  return (
    <section aria-labelledby="progress-title" className={styles.panel}>
      <div className={styles.progressHead}>
        <h2 id="progress-title" className={styles.panelTitle}>
          Today’s progress
        </h2>
        <p className={styles.progressFigure}>
          {progress.total === 0
            ? "Nothing due today"
            : `${progress.done} of ${progress.total} done · ${progress.percent}%`}
        </p>
      </div>
      <ProgressBar label="Today’s progress" percent={progress.percent} />
      <ul role="list" className={styles.stats}>
        {stats.map((stat) => (
          <li key={stat.label}>
            <Link
              href={stat.href}
              className={styles.stat}
              data-urgent={stat.urgent || undefined}
            >
              <span className={styles.statValue}>{stat.value}</span>
              <span className={styles.statLabel}>{stat.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function DashboardContent(workspace: ReadyWorkspace) {
  const { tasks, today } = workspace;
  const { openNewTask } = useTaskUI();

  if (tasks.length === 0) {
    return (
      <EmptyState
        icon={<ListPlus size={28} />}
        title="Welcome! Let’s add your first task"
        action={
          <Button variant="primary" onClick={() => openNewTask()}>
            Add your first task
          </Button>
        }
      >
        Type it in the box above and press Enter, or use the button for more
        options such as a due date and priority.
      </EmptyState>
    );
  }

  const { overdue, dueToday } = groupToday(tasks, today);
  const focus = [...overdue, ...dueToday];
  const comingUp = dueWithin(tasks, addDays(today, 1), 7);

  return (
    <Stack>
      <ProgressPanel {...workspace} />
      <Section
        title="Focus for today"
        count={focus.length}
        action={
          focus.length > PREVIEW_LIMIT ? (
            <ViewAll href="/today" label="See all" />
          ) : null
        }
      >
        {focus.length === 0 ? (
          <SectionNote>
            Nothing due today. Enjoy the clear day, or plan something ahead.
          </SectionNote>
        ) : (
          <TaskList
            tasks={focus.slice(0, PREVIEW_LIMIT)}
            today={today}
            label="Focus for today"
          />
        )}
      </Section>
      <Section
        title="Coming up this week"
        count={comingUp.length}
        action={<ViewAll href="/upcoming" label="Upcoming" />}
      >
        {comingUp.length === 0 ? (
          <SectionNote>Nothing due in the next seven days.</SectionNote>
        ) : (
          <TaskList
            tasks={comingUp.slice(0, PREVIEW_LIMIT)}
            today={today}
            label="Coming up this week"
          />
        )}
      </Section>
    </Stack>
  );
}

export function DashboardView() {
  const greeting = useGreeting();
  const today = useToday();
  const [{ dateFormat }] = usePreferences();

  return (
    <>
      <PageHeader
        title={greeting ?? "Dashboard"}
        description={today ? formatLongDate(today, dateFormat) : " "}
      />
      <div className={styles.quickAdd}>
        <QuickAdd />
      </div>
      <WorkspaceView>
        {(workspace) => <DashboardContent {...workspace} />}
      </WorkspaceView>
    </>
  );
}
