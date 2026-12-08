"use client";

import { Pencil, Plus, Tags, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import {
  PageHeader,
  Section,
  Stack,
  WorkspaceView,
  type ReadyWorkspace,
} from "@/components/shell/PageParts";
import { Button, IconButton } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/States";
import { isCompleted } from "@/lib/task-views";
import type { Category, NewCategory, Task } from "@/lib/types";
import { useWorkspaceActions } from "@/state/WorkspaceProvider";
import { CategoryFields, NAME_REQUIRED } from "./CategoryFields";
import styles from "./views.module.css";

const NEW_CATEGORY: NewCategory = { name: "", color: "BLUE" };

function AddCategoryForm() {
  const { addCategory } = useWorkspaceActions();
  const nameRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState<NewCategory>(NEW_CATEGORY);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const name = value.name.trim();
    if (name === "") {
      setError(NAME_REQUIRED);
      nameRef.current?.focus();
      return;
    }
    setSaving(true);
    const outcome = await addCategory({ ...value, name });
    setSaving(false);
    setError(outcome.ok ? null : outcome.message);
    if (outcome.ok) {
      setValue({ ...NEW_CATEGORY, color: value.color });
    }
    nameRef.current?.focus();
  }

  return (
    <form
      className={`${styles.panel} ${styles.categoryForm}`}
      onSubmit={(event) => void submit(event)}
      noValidate
      aria-label="Add a category"
    >
      <CategoryFields
        value={value}
        onChange={setValue}
        error={error}
        nameRef={nameRef}
      />
      <div>
        <Button
          type="submit"
          variant="primary"
          disabled={saving}
          icon={<Plus size={16} aria-hidden="true" />}
        >
          Add category
        </Button>
      </div>
    </form>
  );
}

interface EditCategoryDialogProps {
  readonly category: Category;
  readonly onClose: () => void;
}

function EditCategoryDialog({ category, onClose }: EditCategoryDialogProps) {
  const { saveCategory } = useWorkspaceActions();
  const nameRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState<NewCategory>({
    name: category.name,
    color: category.color,
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const name = value.name.trim();
    if (name === "") {
      setError(NAME_REQUIRED);
      nameRef.current?.focus();
      return;
    }
    setSaving(true);
    const outcome = await saveCategory(category.id, { ...value, name });
    if (outcome.ok) {
      onClose();
      return;
    }
    setError(outcome.message);
    setSaving(false);
  }

  return (
    <Modal
      title="Edit category"
      size="small"
      onClose={onClose}
      initialFocusRef={nameRef}
    >
      <form onSubmit={(event) => void submit(event)} noValidate>
        <ModalBody>
          <CategoryFields
            value={value}
            onChange={setValue}
            error={error}
            nameRef={nameRef}
          />
        </ModalBody>
        <ModalFooter>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={saving}>
            Save changes
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

function openCount(tasks: readonly Task[], categoryId: number): number {
  return tasks.filter(
    (task) => task.categoryId === categoryId && !isCompleted(task),
  ).length;
}

interface CategoryRowProps {
  readonly category: Category;
  readonly open: number;
  readonly onEdit: () => void;
  readonly onDelete: () => void;
}

function CategoryRow({ category, open, onEdit, onDelete }: CategoryRowProps) {
  return (
    <li className={styles.categoryRow}>
      <span
        className="category-dot"
        data-color={category.color}
        aria-hidden="true"
      />
      <span className={styles.categoryName}>{category.name}</span>
      <Link
        href={`/tasks?category=${category.id}`}
        className={styles.categoryCount}
      >
        {open === 1 ? "1 open task" : `${open} open tasks`}
        <span className="visually-hidden"> in {category.name}</span>
      </Link>
      <IconButton label={`Edit “${category.name}”`} onClick={onEdit}>
        <Pencil size={16} aria-hidden="true" />
      </IconButton>
      <IconButton
        label={`Delete “${category.name}”`}
        variant="dangerGhost"
        onClick={onDelete}
      >
        <Trash2 size={16} aria-hidden="true" />
      </IconButton>
    </li>
  );
}

function CategoriesContent({ tasks, categories }: ReadyWorkspace) {
  const { deleteCategory } = useWorkspaceActions();
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const deletingCount = deleting
    ? tasks.filter((task) => task.categoryId === deleting.id).length
    : 0;

  async function confirmDelete(category: Category): Promise<string | null> {
    const outcome = await deleteCategory(category);
    if (!outcome.ok) {
      return outcome.message;
    }
    setDeleting(null);
    return null;
  }

  return (
    <Stack>
      <AddCategoryForm />
      <Section title="Your categories" count={categories.length}>
        {categories.length === 0 ? (
          <EmptyState icon={<Tags size={28} />} title="No categories yet">
            Categories group related tasks, such as Work or Home. Add one above,
            then pick it when you add or edit a task.
          </EmptyState>
        ) : (
          <ul role="list" className={styles.categoryList}>
            {categories.map((category) => (
              <CategoryRow
                key={category.id}
                category={category}
                open={openCount(tasks, category.id)}
                onEdit={() => setEditing(category)}
                onDelete={() => setDeleting(category)}
              />
            ))}
          </ul>
        )}
      </Section>
      {editing ? (
        <EditCategoryDialog
          category={editing}
          onClose={() => setEditing(null)}
        />
      ) : null}
      {deleting ? (
        <ConfirmDialog
          title="Delete this category?"
          confirmLabel="Delete category"
          cancelLabel="Keep category"
          onCancel={() => setDeleting(null)}
          onConfirm={() => confirmDelete(deleting)}
        >
          <p>
            <strong>“{deleting.name}”</strong> will be deleted.{" "}
            {deletingCount === 0
              ? "No tasks use it."
              : `Its ${deletingCount === 1 ? "task stays" : `${deletingCount} tasks stay`} on your list, without a category.`}
          </p>
        </ConfirmDialog>
      ) : null}
    </Stack>
  );
}

export function CategoriesView() {
  return (
    <>
      <PageHeader
        title="Categories"
        description="Group related tasks, then filter My Tasks by category."
      />
      <WorkspaceView skeletonRows={3}>
        {(workspace) => <CategoriesContent {...workspace} />}
      </WorkspaceView>
    </>
  );
}
