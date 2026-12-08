"use client";

import type { DraggableAttributes, DraggableSyntheticListeners } from "@dnd-kit/core";
import { Check, ChevronDown, ChevronUp, GripVertical, Trash2 } from "lucide-react";
import type { CSSProperties, ReactNode, Ref } from "react";
import { IconButton } from "@/components/ui/Button";
import type { DateKey } from "@/lib/dates";
import type { Task } from "@/lib/types";
import { usePreferences } from "@/lib/use-preferences";
import {
  useCategoryMap,
  useWorkspaceActions,
} from "@/state/WorkspaceProvider";
import { TaskMeta } from "./TaskMeta";
import styles from "./TaskRow.module.css";
import { useTaskUI } from "./TaskUIProvider";

/** Where a row sits in a reorderable list, for its Move up and Move down buttons. */
export interface RowReorder {
  readonly index: number;
  readonly count: number;
  readonly onMove: (from: number, to: number) => void;
}

interface DragHandleProps {
  readonly title: string;
  readonly activatorRef: Ref<HTMLButtonElement>;
  readonly attributes: DraggableAttributes;
  readonly listeners: DraggableSyntheticListeners;
}

/** The grip that picks a row up, with the pointer or with Space and the arrow keys. */
export function DragHandle({ title, activatorRef, attributes, listeners }: DragHandleProps) {
  return (
    <button
      type="button"
      ref={activatorRef}
      className={styles.handle}
      {...attributes}
      {...listeners}
      aria-label={`Drag to reorder “${title}”`}
    >
      <GripVertical size={16} aria-hidden="true" />
    </button>
  );
}

interface TaskRowProps {
  readonly task: Task;
  readonly today: DateKey;
  readonly reorder?: RowReorder;
  /** The drag handle, shown before the checkbox in a sortable list. */
  readonly handle?: ReactNode;
  readonly rowRef?: Ref<HTMLLIElement>;
  readonly style?: CSSProperties;
  readonly dragging?: boolean;
}

export function moveButtonId(taskId: number, direction: "up" | "down"): string {
  return `move-${direction}-${taskId}`;
}

function ReorderButtons({ task, reorder }: { readonly task: Task; readonly reorder: RowReorder }) {
  const { index, count, onMove } = reorder;

  return (
    <span className={styles.moveButtons}>
      <IconButton
        id={moveButtonId(task.id, "up")}
        label={`Move “${task.title}” up`}
        className={styles.moveButton}
        disabled={index === 0}
        onClick={() => onMove(index, index - 1)}
      >
        <ChevronUp size={16} aria-hidden="true" />
      </IconButton>
      <IconButton
        id={moveButtonId(task.id, "down")}
        label={`Move “${task.title}” down`}
        className={styles.moveButton}
        disabled={index === count - 1}
        onClick={() => onMove(index, index + 1)}
      >
        <ChevronDown size={16} aria-hidden="true" />
      </IconButton>
    </span>
  );
}

/** One task: tick it off, open it, delete it, and (in "My order") move it. */
export function TaskRow({
  task,
  today,
  reorder,
  handle,
  rowRef,
  style,
  dragging = false,
}: TaskRowProps) {
  const { toggleTask } = useWorkspaceActions();
  const { openTask, confirmDelete } = useTaskUI();
  const categories = useCategoryMap();
  const [{ dateFormat }] = usePreferences();
  const completed = task.status === "COMPLETED";
  const category =
    task.categoryId === null ? undefined : categories.get(task.categoryId);

  return (
    <li
      ref={rowRef}
      style={style}
      className={styles.row}
      data-task-id={task.id}
      data-status={task.status}
      data-priority={task.priority}
      data-dragging={dragging || undefined}
    >
      {handle}
      <label className={styles.checkTarget}>
        <input
          type="checkbox"
          className={styles.check}
          checked={completed}
          onChange={() => void toggleTask(task)}
          aria-label={`Done: ${task.title}`}
        />
        <Check size={14} strokeWidth={3} className={styles.checkIcon} aria-hidden="true" />
      </label>
      <div className={styles.main}>
        <button
          type="button"
          className={styles.title}
          aria-haspopup="dialog"
          onClick={() => openTask(task.id)}
        >
          {task.title}
        </button>
        <TaskMeta
          task={task}
          category={category}
          today={today}
          dateFormat={dateFormat}
        />
      </div>
      <div className={styles.actions}>
        {reorder ? <ReorderButtons task={task} reorder={reorder} /> : null}
        <IconButton
          label={`Delete “${task.title}”`}
          variant="dangerGhost"
          className={styles.secondaryAction}
          onClick={() => confirmDelete(task)}
        >
          <Trash2 size={18} aria-hidden="true" />
        </IconButton>
      </div>
    </li>
  );
}
