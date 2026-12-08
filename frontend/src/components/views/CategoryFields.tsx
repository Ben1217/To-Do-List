"use client";

import { useId, type RefObject } from "react";
import forms from "@/components/ui/forms.module.css";
import { CATEGORY_NAME_MAX_LENGTH } from "@/lib/task-input";
import {
  CATEGORY_COLORS,
  COLOR_LABELS,
  type CategoryColor,
  type NewCategory,
} from "@/lib/types";
import styles from "./views.module.css";

export const NAME_REQUIRED = "Give the category a name.";

interface CategoryFieldsProps {
  readonly value: NewCategory;
  readonly onChange: (value: NewCategory) => void;
  readonly error: string | null;
  readonly nameRef?: RefObject<HTMLInputElement | null>;
}

/** The name and colour of a category, shared by the add form and the edit dialog. */
export function CategoryFields({
  value,
  onChange,
  error,
  nameRef,
}: CategoryFieldsProps) {
  const id = useId();
  const name = `${id}-color`;

  return (
    <>
      <div className={forms.field}>
        <label htmlFor={id} className={forms.label}>
          Name
        </label>
        <input
          id={id}
          ref={nameRef}
          className={forms.input}
          value={value.name}
          onChange={(event) => onChange({ ...value, name: event.target.value })}
          maxLength={CATEGORY_NAME_MAX_LENGTH}
          autoComplete="off"
          placeholder="e.g. Work, Home, Errands"
          aria-invalid={error !== null}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        {error ? (
          <p id={`${id}-error`} role="alert" className={forms.error}>
            {error}
          </p>
        ) : null}
      </div>
      <fieldset className={forms.fieldset}>
        <legend className={forms.legend}>Colour</legend>
        <div className={styles.swatches}>
          {CATEGORY_COLORS.map((color: CategoryColor) => (
            <label key={color} className={styles.swatch} title={COLOR_LABELS[color]}>
              <input
                type="radio"
                name={name}
                value={color}
                checked={value.color === color}
                onChange={() => onChange({ ...value, color })}
                className={styles.swatchInput}
              />
              <span
                className={`category-dot ${styles.swatchDot}`}
                data-color={color}
                aria-hidden="true"
              />
              <span className="visually-hidden">{COLOR_LABELS[color]}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
