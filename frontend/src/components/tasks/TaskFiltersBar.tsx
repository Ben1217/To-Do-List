"use client";

import { Search, X } from "lucide-react";
import { useId, type RefObject } from "react";
import { Button } from "@/components/ui/Button";
import forms from "@/components/ui/forms.module.css";
import {
  DEFAULT_FILTERS,
  DUE_OPTIONS,
  hasActiveFilters,
  SORT_OPTIONS,
  STATUS_OPTIONS,
  type CategoryFilter,
  type TaskFilters,
} from "@/lib/task-filters";
import { PRIORITIES, PRIORITY_LABELS, type Category } from "@/lib/types";
import styles from "./TaskFiltersBar.module.css";

export const SEARCH_INPUT_ID = "task-search";

interface TaskFiltersBarProps {
  readonly filters: TaskFilters;
  readonly categories: readonly Category[];
  readonly onChange: (filters: TaskFilters) => void;
  readonly searchRef?: RefObject<HTMLInputElement | null>;
}

interface SelectProps {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly options: readonly { readonly value: string; readonly label: string }[];
}

function FilterSelect({ label, value, onChange, options }: SelectProps) {
  const id = useId();

  return (
    <div className={styles.filter}>
      <label htmlFor={id} className={styles.filterLabel}>
        {label}
      </label>
      <select
        id={id}
        className={forms.select}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function parseCategory(value: string): CategoryFilter {
  return value === "any" || value === "none" ? value : Number(value);
}

/** Search, the four filters and the sort order of My Tasks. */
export function TaskFiltersBar({
  filters,
  categories,
  onChange,
  searchRef,
}: TaskFiltersBarProps) {
  const set = (changes: Partial<TaskFilters>) =>
    onChange({ ...filters, ...changes });
  const pick = <T extends string>(values: readonly { value: T }[], raw: string) =>
    values.find((option) => option.value === raw)?.value;

  return (
    <search className={styles.bar} aria-label="Search and filter tasks">
      <div className={styles.search}>
        <Search size={18} aria-hidden="true" className={styles.searchIcon} />
        <label htmlFor={SEARCH_INPUT_ID} className="visually-hidden">
          Search tasks
        </label>
        <input
          id={SEARCH_INPUT_ID}
          ref={searchRef}
          type="search"
          className={`${forms.input} ${styles.searchInput}`}
          placeholder="Search by title or notes"
          value={filters.query}
          onChange={(event) => set({ query: event.target.value })}
          autoComplete="off"
        />
      </div>
      <div className={styles.filters}>
        <FilterSelect
          label="Status"
          value={filters.status}
          options={STATUS_OPTIONS}
          onChange={(raw) => set({ status: pick(STATUS_OPTIONS, raw) ?? "open" })}
        />
        <FilterSelect
          label="Priority"
          value={filters.priority}
          options={[
            { value: "any", label: "Any priority" },
            ...PRIORITIES.map((value) => ({ value, label: PRIORITY_LABELS[value] })),
          ]}
          onChange={(raw) =>
            set({ priority: PRIORITIES.find((value) => value === raw) ?? "any" })
          }
        />
        <FilterSelect
          label="Category"
          value={String(filters.category)}
          options={[
            { value: "any", label: "Any category" },
            { value: "none", label: "No category" },
            ...categories.map((category) => ({
              value: String(category.id),
              label: category.name,
            })),
          ]}
          onChange={(raw) => set({ category: parseCategory(raw) })}
        />
        <FilterSelect
          label="Due"
          value={filters.due}
          options={DUE_OPTIONS}
          onChange={(raw) => set({ due: pick(DUE_OPTIONS, raw) ?? "any" })}
        />
        <FilterSelect
          label="Sort by"
          value={filters.sort}
          options={SORT_OPTIONS}
          onChange={(raw) => set({ sort: pick(SORT_OPTIONS, raw) ?? "manual" })}
        />
      </div>
      {hasActiveFilters(filters) ? (
        <Button
          variant="ghost"
          size="small"
          className={styles.clear}
          icon={<X size={14} aria-hidden="true" />}
          onClick={() => onChange({ ...DEFAULT_FILTERS, sort: filters.sort })}
        >
          Clear filters
        </Button>
      ) : null}
    </search>
  );
}
