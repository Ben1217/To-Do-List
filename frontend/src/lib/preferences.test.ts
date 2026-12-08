import { afterEach, describe, expect, it } from "vitest";
import {
  applyTheme,
  DEFAULT_PREFERENCES,
  parsePreferences,
  PREFERENCES_KEY,
  THEME_SCRIPT,
} from "./preferences";

afterEach(() => {
  window.localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
});

describe("parsePreferences", () => {
  it("uses the defaults when nothing valid was saved", () => {
    expect(parsePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences("not json")).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences("42")).toEqual(DEFAULT_PREFERENCES);
  });

  it("reads saved values and replaces invalid ones with defaults", () => {
    expect(
      parsePreferences(
        JSON.stringify({ theme: "dark", dateFormat: "iso", shortcuts: false }),
      ),
    ).toEqual({ theme: "dark", dateFormat: "iso", shortcuts: false });
    expect(
      parsePreferences(
        JSON.stringify({ theme: "pink", dateFormat: "ymd", shortcuts: "no" }),
      ),
    ).toEqual(DEFAULT_PREFERENCES);
  });
});

describe("themes", () => {
  it("sets a chosen theme on the page and clears it for the system theme", () => {
    const root = document.documentElement;

    applyTheme("dark", root);
    expect(root.dataset.theme).toBe("dark");

    applyTheme("system", root);
    expect(root.hasAttribute("data-theme")).toBe(false);
  });

  it("applies a saved theme before React starts", () => {
    window.localStorage.setItem(PREFERENCES_KEY, '{"theme":"light"}');

    new Function(THEME_SCRIPT)();

    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("leaves the page alone when the saved data is missing or broken", () => {
    new Function(THEME_SCRIPT)();
    window.localStorage.setItem(PREFERENCES_KEY, "{broken");
    new Function(THEME_SCRIPT)();

    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
  });
});
