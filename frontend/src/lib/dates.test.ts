import { describe, expect, it } from "vitest";
import {
  addDays,
  dateKeyOf,
  daysBetween,
  describeDueDate,
  formatLongDate,
  formatShortDate,
  greetingFor,
  parseDateKey,
  toDateKey,
  weekdayName,
  type DateFormat,
} from "./dates";

/** A Saturday. */
const TODAY = "2026-12-05";

describe("date keys", () => {
  it("writes the local calendar day of a moment", () => {
    expect(toDateKey(new Date(2026, 0, 9, 23, 59))).toBe("2026-01-09");
  });

  it("reads a date key as local midnight", () => {
    const date = parseDateKey(TODAY);

    expect([
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      date.getHours(),
    ]).toEqual([2026, 11, 5, 0]);
  });

  it("finds the local day of an API timestamp", () => {
    expect(dateKeyOf(new Date(2026, 11, 5, 23, 30).toISOString())).toBe(TODAY);
  });

  it("adds days across the end of a month and a year", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("counts whole days between dates, even across a clock change", () => {
    expect(daysBetween(TODAY, "2026-12-12")).toBe(7);
    expect(daysBetween(TODAY, "2026-12-04")).toBe(-1);
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
    expect(daysBetween("2026-10-24", "2026-10-26")).toBe(2);
  });
});

describe("formatting", () => {
  it.each<[DateFormat, string]>([
    ["dmy", "5 Dec"],
    ["mdy", "Dec 5"],
    ["iso", "2026-12-05"],
  ])("writes a short %s date", (format, expected) => {
    expect(formatShortDate(TODAY, format, TODAY)).toBe(expected);
  });

  it("adds the year to a short date in another year", () => {
    expect(formatShortDate("2027-01-03", "dmy", TODAY)).toBe("3 Jan 2027");
    expect(formatShortDate("2027-01-03", "mdy", TODAY)).toBe("Jan 3, 2027");
  });

  it.each<[DateFormat, string]>([
    ["dmy", "Saturday 5 December"],
    ["mdy", "Saturday, December 5"],
    ["iso", "Saturday, 2026-12-05"],
  ])("writes a long %s date", (format, expected) => {
    expect(formatLongDate(TODAY, format)).toBe(expected);
  });

  it("names the day of the week", () => {
    expect(weekdayName(TODAY)).toBe("Saturday");
  });
});

describe("describeDueDate", () => {
  it.each([
    [TODAY, "Today"],
    ["2026-12-06", "Tomorrow"],
    ["2026-12-04", "Yesterday"],
    ["2026-12-08", "Tuesday"],
    ["2026-12-11", "Friday"],
    ["2026-12-12", "12 Dec"],
    ["2026-11-20", "20 Nov"],
  ])("describes %s as %s", (key, expected) => {
    expect(describeDueDate(key, TODAY, "dmy")).toBe(expected);
  });

  it("uses the chosen date format for dates further away", () => {
    expect(describeDueDate("2026-12-20", TODAY, "mdy")).toBe("Dec 20");
    expect(describeDueDate("2026-12-20", TODAY, "iso")).toBe("2026-12-20");
  });
});

describe("greetingFor", () => {
  it.each([
    [0, "Good morning"],
    [11, "Good morning"],
    [12, "Good afternoon"],
    [17, "Good afternoon"],
    [18, "Good evening"],
    [23, "Good evening"],
  ])("greets at %i:00 with %s", (hour, expected) => {
    expect(greetingFor(hour)).toBe(expected);
  });
});
