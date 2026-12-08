/**
 * Due dates are calendar days written YYYY-MM-DD ("date keys"). They are
 * compared as text, and "today" is always the user's own local day.
 */
export type DateKey = string;
export type DateFormat = "dmy" | "mdy" | "iso";

export const DATE_FORMATS: readonly DateFormat[] = ["dmy", "mdy", "iso"];

const MS_PER_DAY = 86_400_000;
const LOCALES: Readonly<Record<Exclude<DateFormat, "iso">, string>> = {
  dmy: "en-GB",
  mdy: "en-US",
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function parts(key: DateKey): [number, number, number] {
  const [year, month, day] = key.split("-").map(Number);
  return [year, month, day];
}

/** The local calendar day of a moment. */
export function toDateKey(date: Date): DateKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Local midnight at the start of a calendar day. */
export function parseDateKey(key: DateKey): Date {
  const [year, month, day] = parts(key);
  return new Date(year, month - 1, day);
}

/** The local calendar day of an ISO timestamp from the API. */
export function dateKeyOf(isoTimestamp: string): DateKey {
  return toDateKey(new Date(isoTimestamp));
}

export function addDays(key: DateKey, days: number): DateKey {
  const [year, month, day] = parts(key);
  return toDateKey(new Date(year, month - 1, day + days));
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: DateKey, to: DateKey): number {
  const [fy, fm, fd] = parts(from);
  const [ty, tm, td] = parts(to);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / MS_PER_DAY);
}

/** "5 Dec", "Dec 5" or "2026-12-05", with the year when it is not this year. */
export function formatShortDate(
  key: DateKey,
  format: DateFormat,
  today: DateKey,
): string {
  if (format === "iso") {
    return key;
  }

  const withYear = key.slice(0, 4) !== today.slice(0, 4);

  return new Intl.DateTimeFormat(LOCALES[format], {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(parseDateKey(key));
}

/** "Saturday 5 December", "Saturday, December 5" or "Saturday, 2026-12-05". */
export function formatLongDate(key: DateKey, format: DateFormat): string {
  const date = parseDateKey(key);

  if (format === "iso") {
    return `${weekdayName(key)}, ${key}`;
  }

  return new Intl.DateTimeFormat(LOCALES[format], {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

export function weekdayName(key: DateKey): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "long" }).format(
    parseDateKey(key),
  );
}

/** How a due date reads beside a task: Today, Tomorrow, Yesterday, a weekday this week, or the date. */
export function describeDueDate(
  key: DateKey,
  today: DateKey,
  format: DateFormat,
): string {
  const days = daysBetween(today, key);

  if (days === 0) {
    return "Today";
  }
  if (days === 1) {
    return "Tomorrow";
  }
  if (days === -1) {
    return "Yesterday";
  }
  if (days > 1 && days < 7) {
    return weekdayName(key);
  }

  return formatShortDate(key, format, today);
}

export function greetingFor(hour: number): string {
  if (hour < 12) {
    return "Good morning";
  }
  if (hour < 18) {
    return "Good afternoon";
  }
  return "Good evening";
}
