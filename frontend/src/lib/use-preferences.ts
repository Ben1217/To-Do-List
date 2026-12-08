"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  DEFAULT_PREFERENCES,
  parsePreferences,
  PREFERENCES_KEY,
  type Preferences,
} from "./preferences";

/** A tiny store over localStorage, shared by every component that reads preferences. */

const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedPreferences: Preferences = DEFAULT_PREFERENCES;
/** The last saved preferences when localStorage refused them (e.g. private mode). */
let unsavedRaw: string | null = null;

function readRaw(): string | null {
  if (unsavedRaw !== null) {
    return unsavedRaw;
  }

  try {
    return window.localStorage.getItem(PREFERENCES_KEY);
  } catch {
    return null;
  }
}

function getSnapshot(): Preferences {
  const raw = readRaw();

  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedPreferences = parsePreferences(raw);
  }

  return cachedPreferences;
}

function getServerSnapshot(): Preferences {
  return DEFAULT_PREFERENCES;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/**
 * Saves preferences and tells every reader. When localStorage refuses them
 * (e.g. private mode) they still apply until the page is reloaded.
 */
export function savePreferences(preferences: Preferences): void {
  const raw = JSON.stringify(preferences);

  try {
    window.localStorage.setItem(PREFERENCES_KEY, raw);
    unsavedRaw = null;
  } catch {
    unsavedRaw = raw;
  }
  listeners.forEach((listener) => listener());
}

/** The current preferences, and a function that changes some of them. */
export function usePreferences(): [
  Preferences,
  (changes: Partial<Preferences>) => void,
] {
  const preferences = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const update = useCallback(
    (changes: Partial<Preferences>) =>
      savePreferences({ ...getSnapshot(), ...changes }),
    [],
  );

  return [preferences, update];
}
