import { describe, expect, it, vi } from "vitest";
import {
  GRAPHQL_URL,
  GraphQLRequestError,
  graphqlRequest,
  REQUEST_TIMEOUT_MS,
} from "./graphql";

/** The error fetch gives when the time limit runs out. */
const timedOut = (): DOMException =>
  new DOMException("The operation timed out.", "TimeoutError");

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("graphqlRequest", () => {
  it("posts the query and variables as JSON and returns the data", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ data: { todos: [] } }));
    vi.stubGlobal("fetch", fetchMock);

    const data = await graphqlRequest("query { todos { id } }", { id: 1 });

    expect(data).toEqual({ todos: [] });
    expect(fetchMock).toHaveBeenCalledWith(GRAPHQL_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: "query { todos { id } }",
        variables: { id: 1 },
      }),
      signal: expect.any(AbortSignal),
    });
  });

  it("stops waiting for the API after a time limit", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ data: {} })));

    await graphqlRequest("query { todos { id } }");

    expect(timeout).toHaveBeenCalledWith(REQUEST_TIMEOUT_MS);
    timeout.mockRestore();
  });

  it("explains when the API takes too long to answer", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(timedOut()));

    await expect(graphqlRequest("query { todos { id } }")).rejects.toThrow(
      /took too long to answer/i,
    );
  });

  it("explains when the answer stops arriving part way", async () => {
    const stalled = jsonResponse({ data: {} });
    vi.spyOn(stalled, "json").mockRejectedValue(timedOut());
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(stalled));

    await expect(graphqlRequest("query { todos { id } }")).rejects.toThrow(
      /took too long to answer/i,
    );
  });

  it("throws the first GraphQL error with its code", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          data: null,
          errors: [
            { message: "No to-do has id 9.", extensions: { code: "NOT_FOUND" } },
          ],
        }),
      ),
    );

    const request = graphqlRequest("mutation { deleteTodo(id: 9) { id } }");

    await expect(request).rejects.toBeInstanceOf(GraphQLRequestError);
    await expect(request).rejects.toMatchObject({
      message: "No to-do has id 9.",
      code: "NOT_FOUND",
    });
  });

  it("reads GraphQL errors sent with an HTTP error status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          { errors: [{ message: "Bad variable", extensions: { code: "BAD_USER_INPUT" } }] },
          400,
        ),
      ),
    );

    await expect(graphqlRequest("query { todos { id } }")).rejects.toMatchObject({
      message: "Bad variable",
      code: "BAD_USER_INPUT",
    });
  });

  it("falls back to a general message for an error without one", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ errors: [{}] })),
    );

    await expect(graphqlRequest("query { todos { id } }")).rejects.toMatchObject(
      { message: "The to-do API reported an error.", code: undefined },
    );
  });

  it("reports an HTTP error status that carries no GraphQL errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({}, 503)));

    await expect(graphqlRequest("query { todos { id } }")).rejects.toThrow(
      /HTTP 503/,
    );
  });

  it("explains when the API cannot be reached", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new TypeError("Failed to fetch")),
    );

    await expect(graphqlRequest("query { todos { id } }")).rejects.toThrow(
      /could not reach the to-do api/i,
    );
  });

  it("reports a response that is not GraphQL JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("Bad gateway", { status: 502 })),
    );

    await expect(graphqlRequest("query { todos { id } }")).rejects.toThrow(
      /HTTP 502/,
    );
  });

  it("reports a response without data", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({})));

    await expect(graphqlRequest("query { todos { id } }")).rejects.toThrow(
      /no data/i,
    );
  });
});
