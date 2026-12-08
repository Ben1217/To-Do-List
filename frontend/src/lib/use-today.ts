"use client";

import { useSyncExternalStore } from "react";
import { greetingFor, toDateKey, type DateKey } from "./dates";

const MINUTE_MS = 60_000;

/** Re-checks the date just after midnight and whenever the tab becomes visible again. */
function subscribe(onChange: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const scheduleMidnight = (): void => {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    timer = setTimeout(() => {
      onChange();
      scheduleMidnight();
    }, midnight.getTime() - now.getTime() + 1000);
  };

  scheduleMidnight();
  document.addEventListener("visibilitychange", onChange);

  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}

const getSnapshot = (): DateKey => toDateKey(new Date());

/** The server cannot know the user's day, so it renders without one. */
const getServerSnapshot = (): null => null;

/** The user's local calendar day, or null while rendering on the server. */
export function useToday(): DateKey | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

function subscribeEveryMinute(onChange: () => void): () => void {
  const timer = setInterval(onChange, MINUTE_MS);
  document.addEventListener("visibilitychange", onChange);

  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}

const getGreeting = (): string => greetingFor(new Date().getHours());

/** "Good morning", "Good afternoon" or "Good evening", or null on the server. */
export function useGreeting(): string | null {
  return useSyncExternalStore(subscribeEveryMinute, getGreeting, () => null);
}
