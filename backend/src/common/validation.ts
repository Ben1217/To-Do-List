import { BadRequestException } from '@nestjs/common';

/** Trims required text and checks its length. `field` names it in the error. */
export function requiredText(
  value: string | null | undefined,
  field: string,
  maxLength: number,
): string {
  const text = value?.trim() ?? '';

  if (text.length === 0) {
    throw new BadRequestException(`${field} must not be empty.`);
  }
  if (text.length > maxLength) {
    throw new BadRequestException(
      `${field} must be at most ${maxLength} characters.`,
    );
  }

  return text;
}

/** Trims optional text and checks its length; blank text becomes null. */
export function optionalText(
  value: string | null | undefined,
  field: string,
  maxLength: number,
): string | null {
  const text = value?.trim() ?? '';

  if (text.length > maxLength) {
    throw new BadRequestException(
      `${field} must be at most ${maxLength} characters.`,
    );
  }

  return text.length > 0 ? text : null;
}

/** Narrows client input to one of the allowed values, or rejects it. */
export function oneOf<T extends string>(
  value: unknown,
  allowed: readonly T[],
  field: string,
): T {
  const match = allowed.find((option) => option === value);

  if (match === undefined) {
    throw new BadRequestException(
      `${field} must be one of ${allowed.join(', ')}.`,
    );
  }

  return match;
}

/**
 * Narrows a value read from the database. An unknown value means the data is
 * corrupt, which is a server fault rather than a bad request.
 */
export function storedValue<T extends string>(
  value: string,
  allowed: readonly T[],
  field: string,
): T {
  const match = allowed.find((option) => option === value);

  if (match === undefined) {
    throw new Error(`Unexpected ${field} "${value}" in the database.`);
  }

  return match;
}

const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a real calendar day written YYYY-MM-DD, such as 2026-12-05. */
export function isCalendarDate(value: string): boolean {
  const match = CALENDAR_DATE.exec(value);

  if (match === null) {
    return false;
  }

  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Rejects an update that would change nothing. */
export function requireChanges<T extends object>(data: T): T {
  if (Object.keys(data).length === 0) {
    throw new BadRequestException('Send at least one field to update.');
  }

  return data;
}

/** Trims each item of an optional list of short texts and checks the list's size. */
export function textList(
  values: readonly string[] | null | undefined,
  field: string,
  maxLength: number,
  maxItems: number,
): string[] {
  const items = values ?? [];

  if (items.length > maxItems) {
    throw new BadRequestException(
      `Add at most ${maxItems} ${field.toLowerCase()}s.`,
    );
  }

  return items.map((item) => requiredText(item, field, maxLength));
}
