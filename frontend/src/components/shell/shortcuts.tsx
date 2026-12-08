import styles from "./AppShell.module.css";

/**
 * The app's keys. N, / and ? are single keys, which Settings can turn off;
 * Ctrl+Z and Esc always work. All are ignored while typing in a field, and
 * all but Esc while a dialog is open.
 */
export const SHORTCUTS: readonly {
  readonly key: string;
  readonly action: string;
}[] = [
  { key: "N", action: "Add a new task" },
  { key: "/", action: "Search your tasks" },
  { key: "?", action: "Show these shortcuts" },
  { key: "Ctrl Z", action: "Undo, while a message offers it (⌘ Z on a Mac)" },
  { key: "Esc", action: "Close a dialog" },
];

let searchFocusRequested = false;

/** Asks My Tasks to focus its search box once it has opened. */
export function requestSearchFocus(): void {
  searchFocusRequested = true;
}

/** True once after requestSearchFocus() was called. */
export function takeSearchFocusRequest(): boolean {
  const requested = searchFocusRequested;
  searchFocusRequested = false;
  return requested;
}

export function ShortcutList() {
  return (
    <dl className={styles.shortcuts}>
      {SHORTCUTS.map((shortcut) => (
        <div key={shortcut.key} className={styles.shortcut}>
          <dt>
            <kbd className={styles.kbd}>{shortcut.key}</kbd>
          </dt>
          <dd>{shortcut.action}</dd>
        </div>
      ))}
    </dl>
  );
}
