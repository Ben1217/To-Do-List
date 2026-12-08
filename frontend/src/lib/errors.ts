export const FALLBACK_ERROR = "Something went wrong. Please try again.";

/** A message fit to show the user for an error thrown by an API call. */
export function errorMessage(error: unknown): string {
  return error instanceof Error && error.message.trim() !== ""
    ? error.message
    : FALLBACK_ERROR;
}

/** The result of an action a form waits for: the value, or a message to show. */
export type Outcome<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly message: string };

/** Runs an API call and turns a thrown error into a failed outcome. */
export async function attempt<T>(run: () => Promise<T>): Promise<Outcome<T>> {
  try {
    return { ok: true, value: await run() };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}
