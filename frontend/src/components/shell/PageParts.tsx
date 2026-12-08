"use client";

import { useId, type ReactNode } from "react";
import { ErrorState, ListSkeleton } from "@/components/ui/States";
import type { DateFormat, DateKey } from "@/lib/dates";
import { FALLBACK_ERROR } from "@/lib/errors";
import type { Category, Task, TaskTemplate } from "@/lib/types";
import { usePreferences } from "@/lib/use-preferences";
import { useToday } from "@/lib/use-today";
import {
  useWorkspace,
  useWorkspaceActions,
} from "@/state/WorkspaceProvider";
import styles from "./PageParts.module.css";

interface PageHeaderProps {
  readonly title: string;
  readonly description?: ReactNode;
  readonly actions?: ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.headerText}>
        <h1 className={styles.title}>{title}</h1>
        {description ? <p className={styles.description}>{description}</p> : null}
      </div>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </header>
  );
}

interface SectionProps {
  readonly title: string;
  readonly count?: number;
  readonly tone?: "danger";
  readonly action?: ReactNode;
  readonly children: ReactNode;
}

export function Section({ title, count, tone, action, children }: SectionProps) {
  const id = useId();

  return (
    <section aria-labelledby={id} className={styles.section}>
      <div className={styles.sectionHeader}>
        <h2 id={id} className={styles.sectionTitle} data-tone={tone}>
          {title}
          {count !== undefined ? (
            <span className={styles.sectionCount}>
              <span className="visually-hidden">, </span>
              {count}
              <span className="visually-hidden">
                {count === 1 ? " task" : " tasks"}
              </span>
            </span>
          ) : null}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A short note inside a section that has nothing to list. */
export function SectionNote({ children }: { readonly children: ReactNode }) {
  return <p className={styles.note}>{children}</p>;
}

export function Stack({ children }: { readonly children: ReactNode }) {
  return <div className={styles.stack}>{children}</div>;
}

export interface ReadyWorkspace {
  readonly tasks: readonly Task[];
  readonly categories: readonly Category[];
  readonly templates: readonly TaskTemplate[];
  readonly today: DateKey;
  readonly dateFormat: DateFormat;
}

interface WorkspaceViewProps {
  readonly children: (workspace: ReadyWorkspace) => ReactNode;
  readonly skeletonRows?: number;
}

/** Shows a loading placeholder or the load error until the workspace is ready. */
export function WorkspaceView({ children, skeletonRows }: WorkspaceViewProps) {
  const state = useWorkspace();
  const { reload } = useWorkspaceActions();
  const today = useToday();
  const [{ dateFormat }] = usePreferences();

  if (state.status === "error") {
    return (
      <ErrorState
        message={state.error ?? FALLBACK_ERROR}
        onRetry={() => void reload()}
      />
    );
  }
  if (state.status === "loading" || today === null) {
    return <ListSkeleton rows={skeletonRows} />;
  }

  return children({
    tasks: state.tasks,
    categories: state.categories,
    templates: state.templates,
    today,
    dateFormat,
  });
}
