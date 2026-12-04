import { describe, expect, it, vi } from "vitest";
import { GRAPHQL_URL, GraphQLRequestError, graphqlRequest } from "./graphql";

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
    });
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
