"use client";

import { CircleCheckBig } from "lucide-react";
import {
  PageHeader,
  Section,
  Stack,
  WorkspaceView,
  type ReadyWorkspace,
} from "@/components/shell/PageParts";
import { TaskList } from "@/components/tasks/TaskList";
import { EmptyState } from "@/components/ui/States";
import { addDays, formatLongDate } from "@/lib/dates";
import { groupCompleted } from "@/lib/task-views";

function dayTitle(date: string, today: string, format: ReadyWorkspace["dateFormat"]): string {
  if (date === today) {
    return "Today";
  }
  if (date === addDays(today, -1)) {
    return "Yesterday";
  }
  return formatLongDate(date, format);
}

function CompletedContent({ tasks, today, dateFormat }: ReadyWorkspace) {
  const groups = groupCompleted(tasks);

  if (groups.length === 0) {
    return (
      <EmptyState icon={<CircleCheckBig size={28} />} title="Nothing completed yet">
        Tick a task’s circle when it’s done. It will appear here, and you can
        untick it to bring it back.
      </EmptyState>
    );
  }

  return (
    <Stack>
      {groups.map((group) => {
        const title = dayTitle(group.date, today, dateFormat);
        return (
          <Section key={group.date} title={title} count={group.tasks.length}>
            <TaskList
              tasks={group.tasks}
              today={today}
              label={`Completed ${title}`}
            />
          </Section>
        );
      })}
    </Stack>
  );
}

export function CompletedView() {
  return (
    <>
      <PageHeader
        title="Completed"
        description="Finished tasks by the day you completed them. Untick one to restore it."
      />
      <WorkspaceView>
        {(workspace) => <CompletedContent {...workspace} />}
      </WorkspaceView>
    </>
  );
}
