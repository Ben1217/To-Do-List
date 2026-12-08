import {
  CalendarDays,
  Flag,
  ListChecks,
  LoaderCircle,
  NotebookText,
} from "lucide-react";
import { describeDueDate, type DateFormat, type DateKey } from "@/lib/dates";
import { isCompleted, subtaskProgress } from "@/lib/task-views";
import { PRIORITY_LABELS, type Category, type Task } from "@/lib/types";
import styles from "./TaskRow.module.css";

interface TaskMetaProps {
  readonly task: Task;
  readonly category: Category | undefined;
  readonly today: DateKey;
  readonly dateFormat: DateFormat;
}

type Tone = "danger" | "warning" | "muted";

function dueTone(task: Task, today: DateKey): Tone {
  if (isCompleted(task) || task.dueDate === null) {
    return "muted";
  }
  if (task.dueDate < today) {
    return "danger";
  }
  return task.dueDate === today ? "warning" : "muted";
}

/** The small facts under a task's title: due date, priority, category, steps, notes. */
export function TaskMeta({ task, category, today, dateFormat }: TaskMetaProps) {
  const tone = dueTone(task, today);
  const steps = subtaskProgress(task);

  return (
    <ul role="list" className={styles.meta}>
      {task.dueDate ? (
        <li className={styles.metaItem} data-tone={tone}>
          <CalendarDays size={14} aria-hidden="true" />
          <span className="visually-hidden">Due </span>
          {tone === "danger" ? "Overdue · " : null}
          {describeDueDate(task.dueDate, today, dateFormat)}
        </li>
      ) : null}
      <li className={styles.metaItem} data-priority={task.priority}>
        <Flag size={14} aria-hidden="true" className={styles.flag} />
        {PRIORITY_LABELS[task.priority]}
        <span className="visually-hidden"> priority</span>
      </li>
      {category ? (
        <li className={styles.metaItem}>
          <span
            className="category-dot"
            data-color={category.color}
            aria-hidden="true"
          />
          {category.name}
        </li>
      ) : null}
      {task.status === "IN_PROGRESS" ? (
        <li className={styles.metaItem} data-tone="primary">
          <LoaderCircle size={14} aria-hidden="true" />
          In progress
        </li>
      ) : null}
      {steps.total > 0 ? (
        <li className={styles.metaItem}>
          <ListChecks size={14} aria-hidden="true" />
          <span aria-hidden="true">
            {steps.done}/{steps.total}
          </span>
          <span className="visually-hidden">
            {steps.done} of {steps.total} steps done
          </span>
        </li>
      ) : null}
      {task.description ? (
        <li className={styles.metaItem} title="Has notes">
          <NotebookText size={14} aria-hidden="true" />
          <span className="visually-hidden">Has notes</span>
        </li>
      ) : null}
    </ul>
  );
}
