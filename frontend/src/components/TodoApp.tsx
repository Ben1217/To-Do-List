"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useFocusAfterRemoval } from "@/lib/focus";
import { GraphQLRequestError } from "@/lib/graphql";
import {
  createTodo,
  deleteTodo,
  fetchTodos,
  updateTodo,
  type NewTodo,
  type Todo,
  type TodoChanges,
} from "@/lib/todos";
import styles from "./TodoApp.module.css";
import { TodoForm } from "./TodoForm";
import { TodoItem } from "./TodoItem";

type LoadState =
  | { status: "loading" }
  | { status: "loaded" }
  | { status: "failed"; message: string };

const FALLBACK_ERROR = "Something went wrong. Please try again.";
const GONE_MESSAGE =
  "That to-do no longer exists, so it was removed from the list.";

function messageOf(error: unknown): string {
  return error instanceof Error && error.message !== ""
    ? error.message
    : FALLBACK_ERROR;
}

/** True when the API says the to-do is gone, e.g. deleted in another tab. */
function isNotFound(error: unknown): boolean {
  return error instanceof GraphQLRequestError && error.code === "NOT_FOUND";
}

/** The to-do list: loads the to-dos, then adds, updates and deletes them through the API. */
export function TodoApp() {
  const headingId = useId();
  const [todos, setTodos] = useState<readonly Todo[]>([]);
  const [loadState, setLoadState] = useState<LoadState>({ status: "loading" });
  // Bumped by "Try again" to run the loading effect once more.
  const [loadRequest, setLoadRequest] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const focusAfterRemoval = useFocusAfterRemoval(listRef, titleInputRef);

  useEffect(() => {
    let active = true;

    fetchTodos().then(
      (loaded) => {
        if (active) {
          setTodos(loaded);
          setLoadState({ status: "loaded" });
        }
      },
      (failure: unknown) => {
        if (active) {
          setLoadState({ status: "failed", message: messageOf(failure) });
        }
      },
    );

    return () => {
      active = false;
    };
  }, [loadRequest]);

  function retryLoad(): void {
    setLoadState({ status: "loading" });
    setLoadRequest((count) => count + 1);
  }

  const removeFromList = (id: number): void => {
    focusAfterRemoval(todos.findIndex((todo) => todo.id === id));
    setTodos((current) => current.filter((todo) => todo.id !== id));
  };

  /**
   * Runs one API call: applies its result, or shows why it failed. Resolves to
   * whether it worked. When the call acts on an existing to-do (todoId) that the
   * API no longer has, that to-do is removed from the list instead of lingering.
   */
  async function attempt<T>(
    call: () => Promise<T>,
    apply: (result: T) => void,
    todoId?: number,
  ): Promise<boolean> {
    setError(null);

    try {
      apply(await call());
      return true;
    } catch (failure: unknown) {
      if (todoId !== undefined && isNotFound(failure)) {
        removeFromList(todoId);
        setError(GONE_MESSAGE);
      } else {
        setError(messageOf(failure));
      }
      return false;
    }
  }

  const handleCreate = (input: NewTodo): Promise<boolean> =>
    attempt(
      () => createTodo(input),
      (created) => setTodos((current) => [created, ...current]),
    );

  const handleUpdate = (id: number, changes: TodoChanges): Promise<boolean> =>
    attempt(
      () => updateTodo(id, changes),
      (updated) =>
        setTodos((current) =>
          current.map((todo) => (todo.id === id ? updated : todo)),
        ),
      id,
    );

  const handleDelete = (id: number): Promise<boolean> =>
    attempt(
      () => deleteTodo(id),
      () => removeFromList(id),
      id,
    );

  const remaining = todos.filter((todo) => !todo.completed).length;

  return (
    <section className={styles.app} aria-labelledby={headingId}>
      <header className={styles.header}>
        <h1 id={headingId} className={styles.heading}>
          To-do list
        </h1>
        {/* Always rendered, so screen readers announce each change to the count. */}
        <p role="status" className={styles.count}>
          {todos.length > 0 ? `${remaining} of ${todos.length} remaining` : ""}
        </p>
      </header>

      <TodoForm
        onCreate={handleCreate}
        disabled={loadState.status !== "loaded"}
        titleInputRef={titleInputRef}
      />

      {error !== null && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      {loadState.status === "loading" && (
        <p role="status" className={styles.status}>
          Loading to-dos…
        </p>
      )}

      {loadState.status === "failed" && (
        <div className={styles.loadFailed}>
          <p role="alert" className={styles.error}>
            {loadState.message}
          </p>
          <button
            type="button"
            className={styles.primaryButton}
            onClick={retryLoad}
          >
            Try again
          </button>
        </div>
      )}

      {loadState.status === "loaded" && todos.length === 0 && (
        <p className={styles.status}>
          Nothing to do yet. Add your first to-do above.
        </p>
      )}

      {todos.length > 0 && (
        <ul ref={listRef} className={styles.list}>
          {todos.map((todo) => (
            <TodoItem
              key={todo.id}
              todo={todo}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
