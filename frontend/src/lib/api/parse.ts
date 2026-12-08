/**
 * Small runtime checks for API responses, so a changed schema fails loudly
 * here instead of showing broken data in the interface.
 */

export const UNEXPECTED_SHAPE =
  "The to-do API sent data in an unexpected shape.";

export type Guard<T> = (value: unknown) => value is T;

export const isString: Guard<string> = (value): value is string =>
  typeof value === "string";

export const isNumber: Guard<number> = (value): value is number =>
  typeof value === "number" && Number.isFinite(value);

export const isBoolean: Guard<boolean> = (value): value is boolean =>
  typeof value === "boolean";

export function nullable<T>(guard: Guard<T>): Guard<T | null> {
  return (value): value is T | null => value === null || guard(value);
}

export function oneOf<T extends string>(values: readonly T[]): Guard<T> {
  return (value): value is T =>
    typeof value === "string" && (values as readonly string[]).includes(value);
}

/** Returns the value when the guard accepts it, and throws otherwise. */
export function check<T>(value: unknown, guard: Guard<T>): T {
  if (!guard(value)) {
    throw new Error(UNEXPECTED_SHAPE);
  }

  return value;
}

export function asRecord(value: unknown): Readonly<Record<string, unknown>> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(UNEXPECTED_SHAPE);
  }

  return value as Record<string, unknown>;
}

/** Reads one field and checks its type. */
export function read<T>(
  source: Readonly<Record<string, unknown>>,
  key: string,
  guard: Guard<T>,
): T {
  return check(source[key], guard);
}

/** Checks that a value is a list and parses each item. */
export function asList<T>(value: unknown, parse: (item: unknown) => T): T[] {
  if (!Array.isArray(value)) {
    throw new Error(UNEXPECTED_SHAPE);
  }

  return value.map((item: unknown) => parse(item));
}
