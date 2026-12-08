import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_FILTERS } from "./task-filters";
import { useUrlFilters } from "./use-url-filters";

let currentParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useSearchParams: () => currentParams,
}));

describe("useUrlFilters", () => {
  beforeEach(() => {
    currentParams = new URLSearchParams();
    window.history.replaceState(null, "", "/tasks");
  });

  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("starts from the filters in the URL", () => {
    currentParams = new URLSearchParams("category=2&sort=due");

    const { result } = renderHook(() => useUrlFilters());

    expect(result.current[0]).toEqual({
      ...DEFAULT_FILTERS,
      category: 2,
      sort: "due",
    });
  });

  it("writes changed filters to the URL without adding a history entry", () => {
    const { result } = renderHook(() => useUrlFilters());
    const before = window.history.length;

    act(() => result.current[1]({ ...DEFAULT_FILTERS, query: "report" }));

    expect(result.current[0].query).toBe("report");
    expect(window.location.search).toBe("?q=report");
    expect(window.history.length).toBe(before);
  });

  it("keeps its filters when the URL catches up with what it wrote", () => {
    const { result, rerender } = renderHook(() => useUrlFilters());

    act(() => result.current[1]({ ...DEFAULT_FILTERS, query: "rep" }));
    currentParams = new URLSearchParams("q=rep");
    rerender();

    expect(result.current[0].query).toBe("rep");
  });

  it("follows a navigation to the same page with other filters", () => {
    const { result, rerender } = renderHook(() => useUrlFilters());
    act(() => result.current[1]({ ...DEFAULT_FILTERS, query: "dentist" }));
    currentParams = new URLSearchParams("q=dentist");
    rerender();

    currentParams = new URLSearchParams();
    rerender();

    expect(result.current[0]).toEqual(DEFAULT_FILTERS);
  });
});
