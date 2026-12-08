"use client";

import { CopyPlus, Monitor, Moon, Sun, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import {
  PageHeader,
  Section,
  Stack,
  WorkspaceView,
  type ReadyWorkspace,
} from "@/components/shell/PageParts";
import { ShortcutList } from "@/components/shell/shortcuts";
import { IconButton } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import forms from "@/components/ui/forms.module.css";
import {
  SegmentedControl,
  type SegmentOption,
} from "@/components/ui/SegmentedControl";
import { EmptyState } from "@/components/ui/States";
import { formatShortDate, type DateFormat } from "@/lib/dates";
import type { Theme } from "@/lib/preferences";
import { PRIORITY_LABELS, type TaskTemplate } from "@/lib/types";
import { usePreferences } from "@/lib/use-preferences";
import { useToday } from "@/lib/use-today";
import { useWorkspaceActions } from "@/state/WorkspaceProvider";
import styles from "./views.module.css";

const THEME_OPTIONS: readonly SegmentOption<Theme>[] = [
  { value: "system", label: "Device", icon: <Monitor size={16} aria-hidden="true" /> },
  { value: "light", label: "Light", icon: <Sun size={16} aria-hidden="true" /> },
  { value: "dark", label: "Dark", icon: <Moon size={16} aria-hidden="true" /> },
];

const FORMAT_NAMES: Readonly<Record<DateFormat, string>> = {
  dmy: "Day first",
  mdy: "Month first",
  iso: "Year first",
};

/** An example date for each format, such as "5 Dec" or "Dec 5". */
function dateFormatOptions(today: string | null): SegmentOption<DateFormat>[] {
  return (Object.keys(FORMAT_NAMES) as DateFormat[]).map((format) => ({
    value: format,
    label: today
      ? `${FORMAT_NAMES[format]} · ${formatShortDate(today, format, today)}`
      : FORMAT_NAMES[format],
  }));
}

function ShortcutsSetting() {
  const [{ shortcuts }, update] = usePreferences();
  const id = useId();

  return (
    <div className={styles.settingStack}>
      <label htmlFor={id} className={styles.toggle}>
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={shortcuts}
          onChange={(event) => update({ shortcuts: event.target.checked })}
          className={styles.toggleInput}
        />
        <span>Use single-key keyboard shortcuts</span>
      </label>
      {shortcuts ? <ShortcutList /> : null}
    </div>
  );
}

function templateSummary(template: TaskTemplate): string {
  const steps = template.subtasks.length;
  const parts = [
    `“${template.title}”`,
    `${PRIORITY_LABELS[template.priority]} priority`,
    ...(steps > 0 ? [steps === 1 ? "1 step" : `${steps} steps`] : []),
  ];
  return parts.join(" · ");
}

function TemplateList({ templates }: ReadyWorkspace) {
  const { deleteTemplate } = useWorkspaceActions();
  const [deleting, setDeleting] = useState<TaskTemplate | null>(null);

  async function confirmDelete(template: TaskTemplate): Promise<string | null> {
    const outcome = await deleteTemplate(template);
    if (!outcome.ok) {
      return outcome.message;
    }
    setDeleting(null);
    return null;
  }

  if (templates.length === 0) {
    return (
      <EmptyState icon={<CopyPlus size={28} />} title="No templates yet">
        Open a task and choose <strong>Save as template</strong>. New tasks can
        then start from it, with the same notes, priority and steps.
      </EmptyState>
    );
  }

  return (
    <>
      <ul role="list" className={styles.categoryList}>
        {templates.map((template) => (
          <li key={template.id} className={styles.categoryRow}>
            <span className={styles.templateText}>
              <span className={styles.categoryName}>{template.name}</span>
              <span className={styles.templateMeta}>
                {templateSummary(template)}
              </span>
            </span>
            <IconButton
              label={`Delete template “${template.name}”`}
              variant="dangerGhost"
              onClick={() => setDeleting(template)}
            >
              <Trash2 size={16} aria-hidden="true" />
            </IconButton>
          </li>
        ))}
      </ul>
      {deleting ? (
        <ConfirmDialog
          title="Delete this template?"
          confirmLabel="Delete template"
          cancelLabel="Keep template"
          onCancel={() => setDeleting(null)}
          onConfirm={() => confirmDelete(deleting)}
        >
          <p>
            <strong>“{deleting.name}”</strong> will be deleted. Tasks already
            made from it are not changed.
          </p>
        </ConfirmDialog>
      ) : null}
    </>
  );
}

export function SettingsView() {
  const [preferences, update] = usePreferences();
  const today = useToday();

  return (
    <>
      <PageHeader
        title="Settings"
        description="These choices are saved in this browser."
      />
      <Stack>
        <Section title="Appearance">
          <div className={styles.panel}>
            <SegmentedControl
              legend="Theme"
              name="theme"
              value={preferences.theme}
              options={THEME_OPTIONS}
              onChange={(theme) => update({ theme })}
            />
            <p className={forms.hint}>
              Device follows your system’s light or dark setting.
            </p>
          </div>
        </Section>
        <Section title="Dates">
          <div className={styles.panel}>
            <SegmentedControl
              legend="Date format"
              name="date-format"
              value={preferences.dateFormat}
              options={dateFormatOptions(today)}
              onChange={(dateFormat) => update({ dateFormat })}
            />
          </div>
        </Section>
        <Section title="Keyboard shortcuts">
          <div className={styles.panel}>
            <ShortcutsSetting />
          </div>
        </Section>
        <Section title="Task templates">
          <WorkspaceView skeletonRows={2}>
            {(workspace) => <TemplateList {...workspace} />}
          </WorkspaceView>
        </Section>
      </Stack>
    </>
  );
}
