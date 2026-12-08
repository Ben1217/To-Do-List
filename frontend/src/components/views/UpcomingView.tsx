"use client";

import { CalendarDays } from "lucide-react";
import {
  PageHeader,
  Section,
  Stack,
  WorkspaceView,
  type ReadyWorkspace,
} from "@/components/shell/PageParts";
import { TaskList } from "@/components/tasks/TaskList";
import { useTaskUI } from "@/components/tasks/TaskUIProvider";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";
import { addDays, formatLongDate } from "@/lib/dates";
import { groupUpcoming } from "@/lib/task-views";

function UpcomingContent({ tasks, today, dateFormat }: ReadyWorkspace) {
  const { openNewTask } = useTaskUI();
  const groups = groupUpcoming(tasks, today);

  if (groups.length === 0) {
    return (
      <EmptyState
        icon={<CalendarDays size={28} />}
        title="Nothing scheduled ahead"
        action={
          <Button
            variant="primary"
            onClick={() => openNewTask({ dueDate: addDays(today, 1) })}
          >
            Plan a task for tomorrow
          </Button>
        }
      >
        Tasks with a due date after today appear here, grouped by day.
      </EmptyState>
    );
  }

  return (
    <Stack>
      {groups.map((group) => {
        const long = formatLongDate(group.date, dateFormat);
        const title =
          group.date === addDays(today, 1) ? `Tomorrow · ${long}` : long;
        return (
          <Section key={group.date} title={title} count={group.tasks.length}>
            <TaskList tasks={group.tasks} today={today} label={title} />
          </Section>
        );
      })}
    </Stack>
  );
}

export function UpcomingView() {
  return (
    <>
      <PageHeader
        title="Upcoming"
        description="Open tasks due after today, soonest first."
      />
      <WorkspaceView>
        {(workspace) => <UpcomingContent {...workspace} />}
      </WorkspaceView>
    </>
  );
}
