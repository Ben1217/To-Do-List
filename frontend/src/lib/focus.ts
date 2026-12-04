import { useEffect, useRef, type RefObject } from "react";

/** True when nothing has focus, e.g. because the focused element was just removed. */
export function isFocusLost(): boolean {
  const active = document.activeElement;
  return active === null || active === document.body;
}

/**
 * Keeps keyboard users in place when a list item is removed. Call the returned
 * function with the removed item's index just before removing it. After the
 * next render, focus moves to the checkbox of the item now at that index (or
 * the last item), or to `fallback` when the list is empty. Focus the user has
 * already moved somewhere else is left alone.
 */
export function useFocusAfterRemoval(
  list: RefObject<HTMLElement | null>,
  fallback: RefObject<HTMLElement | null>,
): (removedIndex: number) => void {
  const pendingIndex = useRef<number | null>(null);

  useEffect(() => {
    const index = pendingIndex.current;
    if (index === null) {
      return;
    }
    pendingIndex.current = null;

    if (!isFocusLost()) {
      return;
    }

    const checkboxes =
      list.current?.querySelectorAll<HTMLInputElement>(
        'input[type="checkbox"]',
      ) ?? [];
    const next = checkboxes[Math.min(index, checkboxes.length - 1)];
    (next ?? fallback.current)?.focus();
  });

  return (removedIndex: number): void => {
    pendingIndex.current = removedIndex;
  };
}
