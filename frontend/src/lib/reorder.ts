import type { Task } from "./types";

/**
 * Moves one visible task from index `from` to index `to` of `visibleIds`, and
 * returns the new order of every task. Tasks hidden by a filter keep their
 * slots, so reordering a filtered list never shuffles the hidden ones.
 * `visibleIds` must appear in `allIds` in the same relative order.
 */
export function moveWithin(
  allIds: readonly number[],
  visibleIds: readonly number[],
  from: number,
  to: number,
): number[] {
  const inRange = (index: number): boolean =>
    index >= 0 && index < visibleIds.length;

  if (from === to || !inRange(from) || !inRange(to)) {
    return [...allIds];
  }

  const moved = visibleIds.filter((_, index) => index !== from);
  const reordered = [...moved.slice(0, to), visibleIds[from], ...moved.slice(to)];
  const visible = new Set(visibleIds);
  let next = 0;

  return allIds.map((id) => (visible.has(id) ? reordered[next++] : id));
}

/** Each task's place in a task id → position map. */
export type Positions = ReadonlyMap<number, number>;

/** Each task's place in the given order, numbered 0, 1, 2… as the API will store it. */
export function positionsFor(orderedIds: readonly number[]): Positions {
  return new Map(orderedIds.map((id, position) => [id, position]));
}

/** Each task's current place in the user's own order. */
export function positionsOf(tasks: readonly Task[]): Positions {
  return new Map(tasks.map((task) => [task.id, task.position]));
}
