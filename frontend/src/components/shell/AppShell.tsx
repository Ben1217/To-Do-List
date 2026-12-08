"use client";

import { ListChecks, Menu, Plus } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useTaskUI } from "@/components/tasks/TaskUIProvider";
import { Button, IconButton } from "@/components/ui/Button";
import { MAIN_CONTENT_ID, Modal, ModalBody } from "@/components/ui/Modal";
import { applyTheme } from "@/lib/preferences";
import { usePreferences } from "@/lib/use-preferences";
import styles from "./AppShell.module.css";
import { KeyboardShortcuts } from "./KeyboardShortcuts";
import { NavLinks } from "./NavLinks";

function Brand() {
  return (
    <div className={styles.brand}>
      <span className={styles.logo} aria-hidden="true">
        <ListChecks size={18} />
      </span>
      To-do List
    </div>
  );
}

/** Keeps the page's colour theme in step with the saved preference. */
function ThemeSync() {
  const [{ theme }] = usePreferences();

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  return null;
}

function ShortcutTip() {
  const [{ shortcuts }] = usePreferences();

  return shortcuts ? (
    <p className={styles.tip}>
      Press <kbd className={styles.kbd}>?</kbd> for keyboard shortcuts
    </p>
  ) : null;
}

/**
 * The frame around every page: a sidebar on wide screens; on small screens a
 * top bar with a Menu button and a floating Add task button.
 */
export function AppShell({ children }: { readonly children: ReactNode }) {
  const { openNewTask } = useTaskUI();
  const [menuOpen, setMenuOpen] = useState(false);
  const addIcon = <Plus size={18} aria-hidden="true" />;

  return (
    <div className={styles.shell}>
      <a href={`#${MAIN_CONTENT_ID}`} className={styles.skipLink}>
        Skip to main content
      </a>
      <aside className={styles.sidebar}>
        <Brand />
        <Button
          variant="primary"
          className={styles.addButton}
          icon={addIcon}
          onClick={() => openNewTask()}
        >
          Add task
        </Button>
        <nav aria-label="Main">
          <NavLinks />
        </nav>
        <ShortcutTip />
      </aside>
      <header className={styles.topbar}>
        <IconButton
          label="Open menu"
          aria-haspopup="dialog"
          onClick={() => setMenuOpen(true)}
        >
          <Menu size={22} aria-hidden="true" />
        </IconButton>
        <Brand />
      </header>
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className={styles.main}>
        <div className={styles.content}>{children}</div>
      </main>
      <Button
        variant="primary"
        className={styles.fab}
        icon={addIcon}
        onClick={() => openNewTask()}
      >
        Add task
      </Button>
      {menuOpen ? (
        <Modal
          title="Menu"
          placement="start"
          onClose={() => setMenuOpen(false)}
        >
          <ModalBody>
            <nav aria-label="Main">
              <NavLinks onNavigate={() => setMenuOpen(false)} />
            </nav>
          </ModalBody>
        </Modal>
      ) : null}
      <KeyboardShortcuts />
      <ThemeSync />
    </div>
  );
}
