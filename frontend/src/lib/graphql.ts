/** Where the browser sends GraphQL requests. Set NEXT_PUBLIC_GRAPHQL_URL to change it. */
export const GRAPHQL_URL =
  process.env.NEXT_PUBLIC_GRAPHQL_URL || "http://localhost:4000/graphql";

/** A failed call to the to-do API, with the GraphQL error code when the API sent one. */
export class GraphQLRequestError extends Error {
  readonly code: string | undefined;

  constructor(message: string, code?: string) {
    super(message);
    this.name = "GraphQLRequestError";
    this.code = code;
  }
}

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null;
}

function unexpectedResponse(status: number): GraphQLRequestError {
  return new GraphQLRequestError(
    `The to-do API sent an unexpected response (HTTP ${status}).`,
  );
}

/** The first error in a GraphQL "errors" list, or undefined when there is none. */
function firstError(errors: unknown): GraphQLRequestError | undefined {
  if (!Array.isArray(errors) || errors.length === 0) {
    return undefined;
  }

  const error: unknown = errors[0];
  const message =
    isObject(error) && typeof error.message === "string"
      ? error.message
      : "The to-do API reported an error.";
  const extensions = isObject(error) ? error.extensions : undefined;
  const code =
    isObject(extensions) && typeof extensions.code === "string"
      ? extensions.code
      : undefined;

  return new GraphQLRequestError(message, code);
}

async function readBody(response: Response): Promise<JsonObject> {
  let body: unknown;

  try {
    body = await response.json();
  } catch {
    throw unexpectedResponse(response.status);
  }

  if (!isObject(body)) {
    throw unexpectedResponse(response.status);
  }

  return body;
}

/**
 * Sends one GraphQL operation to the to-do API and returns its "data" object.
 * Throws a GraphQLRequestError with a message fit to show the user when the
 * API cannot be reached, reports an error, or answers with something else.
 */
export async function graphqlRequest(
  query: string,
  variables?: JsonObject,
): Promise<JsonObject> {
  let response: Response;

  try {
    response = await fetch(GRAPHQL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables }),
    });
  } catch {
    throw new GraphQLRequestError(
      `Could not reach the to-do API at ${GRAPHQL_URL}. Is the backend running?`,
    );
  }

  const body = await readBody(response);
  const error = firstError(body.errors);

  if (error !== undefined) {
    throw error;
  }

  if (!response.ok) {
    throw unexpectedResponse(response.status);
  }

  if (!isObject(body.data)) {
    throw new GraphQLRequestError("The to-do API returned no data.");
  }

  return body.data;
}
