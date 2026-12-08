"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useEffect, useRef, type FocusEvent, type RefObject } from "react";
import type { DateKey } from "@/lib/dates";
import type { Task } from "@/lib/types";
import { DragHandle, moveButtonId, TaskRow } from "./TaskRow";
import styles from "./TaskRow.module.css";

interface TaskListProps {
  readonly tasks: readonly Task[];
  readonly today: DateKey;
  /** Names the list for screen readers, e.g. "Overdue tasks". */
  readonly label: string;
}

interface FocusKeeper {
  readonly ref: RefObject<HTMLUListElement | null>;
  readonly onFocus: (event: FocusEvent<HTMLUListElement>) => void;
  readonly onBlur: (event: FocusEvent<HTMLUListElement>) => void;
}

/**
 * Keeps keyboard focus in the list when the focused task leaves it, as a ticked task
 * leaves a list of tasks to do. Focus moves to the checkbox of the task now in its place,
 * or of the new last task, instead of falling back to the start of the page. It never
 * takes focus from somewhere the user has moved on to.
 */
function useFocusKeeper(tasks: readonly Task[]): FocusKeeper {
  const ref = useRef<HTMLUListElement>(null);
  const focusedId = useRef<number | null>(null);
  const shown = useRef(tasks);

  useEffect(() => {
    const before = shown.current;
    shown.current = tasks;
    const id = focusedId.current;
    if (id === null || tasks.some((task) => task.id === id)) {
      return;
    }
    focusedId.current = null;
    const next = tasks.at(Math.min(before.findIndex((task) => task.id === id), tasks.length - 1));
    if (next === undefined || document.activeElement !== document.body) {
      return;
    }
    // Looked up inside this list: other pages, kept hidden, show the same tasks.
    ref.current
      ?.querySelector<HTMLInputElement>(`[data-task-id="${next.id}"] input[type="checkbox"]`)
      ?.focus();
  }, [tasks]);

  return {
    ref,
    onFocus: (event) => {
      const row = event.target instanceof Element ? event.target.closest("[data-task-id]") : null;
      focusedId.current = row instanceof HTMLElement ? Number(row.dataset.taskId) : null;
    },
    onBlur: (event) => {
      const list = event.currentTarget;
      const goingTo = event.relatedTarget;
      if (goingTo instanceof Node) {
        if (!list.contains(goingTo)) {
          focusedId.current = null;
        }
        return;
      }
      // Focus went nowhere: the task's row was removed, or the user clicked the page.
      // Only a row still on the page means the user moved away, so look once it settles.
      const left = event.target;
      setTimeout(() => {
        if (left.isConnected && !list.contains(document.activeElement)) {
          focusedId.current = null;
        }
      });
    },
  };
}

/** A plain list of tasks. */
export function TaskList({ tasks, today, label }: TaskListProps) {
  const focusKeeper = useFocusKeeper(tasks);

  return (
    <ul role="list" aria-label={label} className={styles.list} {...focusKeeper}>
      {tasks.map((task) => (
        <TaskRow key={task.id} task={task} today={today} />
      ))}
    </ul>
  );
}

const DRAG_INSTRUCTIONS =
  "To move a task, press space on its handle, use the up and down arrow keys, then press space again to drop it, or escape to cancel. You can also use the Move up and Move down buttons.";

function announcementsFor(tasks: readonly Task[]): Announcements {
  const title = (id: UniqueIdentifier): string =>
    tasks.find((task) => task.id === id)?.title ?? "Task";
  const position = (id: UniqueIdentifier): string =>
    `position ${tasks.findIndex((task) => task.id === id) + 1} of ${tasks.length}`;

  return {
    onDragStart: ({ active }) =>
      `Picked up “${title(active.id)}”, ${position(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `“${title(active.id)}” is over ${position(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `Dropped “${title(active.id)}” at ${position(over.id)}.`
        : `Dropped “${title(active.id)}”.`,
    onDragCancel: ({ active }) =>
      `Moving “${title(active.id)}” was cancelled.`,
  };
}

interface SortableRowProps {
  readonly task: Task;
  readonly today: DateKey;
  readonly index: number;
  readonly count: number;
  readonly onMove: (from: number, to: number) => void;
}

function SortableRow({ task, today, index, count, onMove }: SortableRowProps) {
  const sortable = useSortable({ id: task.id });

  return (
    <TaskRow
      task={task}
      today={today}
      rowRef={sortable.setNodeRef}
      style={{
        transform: CSS.Translate.toString(sortable.transform),
        transition: sortable.transition,
      }}
      dragging={sortable.isDragging}
      reorder={{ index, count, onMove }}
      handle={
        <DragHandle
          title={task.title}
          activatorRef={sortable.setActivatorNodeRef}
          attributes={sortable.attributes}
          listeners={sortable.listeners}
        />
      }
    />
  );
}

interface SortableTaskListProps extends TaskListProps {
  /** Moves the task at `from` to `to`, both indexes into `tasks`. */
  readonly onMove: (from: number, to: number) => void;
}

/** A list in the user's own order: drag a handle, or use Move up and Move down. */
export function SortableTaskList({
  tasks,
  today,
  label,
  onMove,
}: SortableTaskListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  /** The Move button to focus again once React has moved its row. */
  const focusAfterMove = useRef<string | null>(null);
  const focusKeeper = useFocusKeeper(tasks);

  useEffect(() => {
    const id = focusAfterMove.current;
    focusAfterMove.current = null;
    if (id !== null) {
      document.getElementById(id)?.focus();
    }
  }, [tasks]);

  function moveWithButtons(from: number, to: number): void {
    const task = tasks[from];
    const last = to === 0 || to === tasks.length - 1;
    const direction = to < from ? "up" : "down";
    const opposite = direction === "up" ? "down" : "up";
    focusAfterMove.current = moveButtonId(task.id, last ? opposite : direction);
    onMove(from, to);
  }

  function dragEnded({ active, over }: DragEndEvent): void {
    if (over === null || active.id === over.id) {
      return;
    }
    onMove(
      tasks.findIndex((task) => task.id === active.id),
      tasks.findIndex((task) => task.id === over.id),
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={dragEnded}
      accessibility={{
        announcements: announcementsFor(tasks),
        screenReaderInstructions: { draggable: DRAG_INSTRUCTIONS },
      }}
    >
      <SortableContext
        items={tasks.map((task) => task.id)}
        strategy={verticalListSortingStrategy}
      >
        <ul role="list" aria-label={label} className={styles.list} {...focusKeeper}>
          {tasks.map((task, index) => (
            <SortableRow
              key={task.id}
              task={task}
              today={today}
              index={index}
              count={tasks.length}
              onMove={moveWithButtons}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
