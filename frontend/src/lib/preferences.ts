import { DATE_FORMATS, type DateFormat } from "./dates";

/** Per-device settings, kept in localStorage. */

export type Theme = "system" | "light" | "dark";

export interface Preferences {
  readonly theme: Theme;
  readonly dateFormat: DateFormat;
  /** Whether single-key shortcuts such as N and / are on. */
  readonly shortcuts: boolean;
}

export const THEMES: readonly Theme[] = ["system", "light", "dark"];

export const DEFAULT_PREFERENCES: Preferences = {
  theme: "system",
  dateFormat: "dmy",
  shortcuts: true,
};

export const PREFERENCES_KEY = "todo.preferences";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Reads saved preferences, falling back to the default for anything missing or invalid. */
export function parsePreferences(raw: string | null): Preferences {
  let saved: unknown = null;

  try {
    saved = raw === null ? null : JSON.parse(raw);
  } catch {
    saved = null;
  }

  if (!isRecord(saved)) {
    return DEFAULT_PREFERENCES;
  }

  const { theme, dateFormat, shortcuts } = saved;

  return {
    theme: THEMES.find((value) => value === theme) ?? DEFAULT_PREFERENCES.theme,
    dateFormat:
      DATE_FORMATS.find((value) => value === dateFormat) ??
      DEFAULT_PREFERENCES.dateFormat,
    shortcuts:
      typeof shortcuts === "boolean" ? shortcuts : DEFAULT_PREFERENCES.shortcuts,
  };
}

/** Sets or clears data-theme on <html>; "system" follows the device setting. */
export function applyTheme(
  theme: Theme,
  root: HTMLElement = document.documentElement,
): void {
  if (theme === "system") {
    root.removeAttribute("data-theme");
  } else {
    root.setAttribute("data-theme", theme);
  }
}

/**
 * Runs in <head> before the first paint, so a saved light or dark theme never
 * flashes the other one. It does what applyTheme does, without React.
 */
export const THEME_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem(${JSON.stringify(
  PREFERENCES_KEY,
)})||"{}");if(p&&(p.theme==="light"||p.theme==="dark"))document.documentElement.setAttribute("data-theme",p.theme)}catch(e){}})()`;
