"use client";

import {
  CalendarDays,
  CircleCheckBig,
  LayoutDashboard,
  ListTodo,
  Settings,
  Sun,
  Tags,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { countTasks, type TaskCounts } from "@/lib/task-views";
import { useToday } from "@/lib/use-today";
import { useWorkspace } from "@/state/WorkspaceProvider";
import styles from "./AppShell.module.css";

interface NavItem {
  readonly href: string;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly count?: keyof TaskCounts;
}

const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/tasks", label: "My Tasks", icon: ListTodo, count: "open" },
  { href: "/today", label: "Today", icon: Sun, count: "today" },
  { href: "/upcoming", label: "Upcoming", icon: CalendarDays, count: "upcoming" },
  { href: "/completed", label: "Completed", icon: CircleCheckBig, count: "completed" },
  { href: "/categories", label: "Categories", icon: Tags },
  { href: "/settings", label: "Settings", icon: Settings },
];

function CountBadge({ count, overdue }: { readonly count: number; readonly overdue: number }) {
  return (
    <span className={styles.count} data-urgent={overdue > 0 || undefined}>
      {count}
      <span className="visually-hidden">
        {overdue > 0 ? ` tasks, ${overdue} overdue` : " tasks"}
      </span>
    </span>
  );
}

/** The main navigation, with how many tasks each view holds. */
export function NavLinks({ onNavigate }: { readonly onNavigate?: () => void }) {
  const pathname = usePathname();
  const { status, tasks } = useWorkspace();
  const today = useToday();
  const counts = status === "ready" && today ? countTasks(tasks, today) : null;

  return (
    <ul role="list" className={styles.nav}>
      {NAV_ITEMS.map(({ href, label, icon: Icon, count }) => {
        const value = counts && count ? counts[count] : 0;
        const overdue = count === "today" && counts ? counts.overdue : 0;
        return (
          <li key={href}>
            <Link
              href={href}
              className={styles.navLink}
              aria-current={pathname === href ? "page" : undefined}
              onClick={onNavigate}
            >
              <Icon size={18} aria-hidden="true" />
              <span className={styles.navLabel}>{label}</span>
              {value > 0 ? <CountBadge count={value} overdue={overdue} /> : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
