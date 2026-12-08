"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  filtersFromParams,
  filtersToSearch,
  type TaskFilters,
} from "./task-filters";

/**
 * The My Tasks filters, kept in the URL so a filtered list can be bookmarked,
 * shared or refreshed.
 *
 * The filters live in state so the search box responds to every keystroke;
 * each change also replaces the URL. When the URL changes to something these
 * filters did not write (a link to the same page with other filters), the
 * filters follow it. Must render inside a <Suspense> boundary.
 */
export function useUrlFilters(): [TaskFilters, (next: TaskFilters) => void] {
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const [filters, setFilters] = useState<TaskFilters>(() =>
    filtersFromParams(searchParams),
  );
  const [seenSearch, setSeenSearch] = useState(search);

  if (search !== seenSearch) {
    setSeenSearch(search);
    const written = filtersToSearch(filters).replace(/^\?/, "");
    if (search !== written) {
      setFilters(filtersFromParams(searchParams));
    }
  }

  function changeFilters(next: TaskFilters): void {
    setFilters(next);
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${filtersToSearch(next)}`,
    );
  }

  return [filters, changeFilters];
}
