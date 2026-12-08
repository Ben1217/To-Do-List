import { Prisma } from '../generated/prisma/client';

/** Prisma's error code when a unique constraint (such as a category name) is violated. */
export const UNIQUE_CONSTRAINT_FAILED = 'P2002';

/** True when `error` is a known Prisma request error with the given code. */
export function isPrismaError(error: unknown, code: string): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === code
  );
}
