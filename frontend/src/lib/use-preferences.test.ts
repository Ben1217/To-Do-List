import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_PREFERENCES, PREFERENCES_KEY } from "./preferences";
import { usePreferences } from "./use-preferences";

afterEach(() => {
  window.localStorage.clear();
});

describe("usePreferences", () => {
  it("starts from the defaults and saves a change for every reader", () => {
    const first = renderHook(() => usePreferences());
    const second = renderHook(() => usePreferences());

    expect(first.result.current[0]).toEqual(DEFAULT_PREFERENCES);

    act(() => first.result.current[1]({ theme: "dark" }));

    expect(second.result.current[0]).toEqual({
      ...DEFAULT_PREFERENCES,
      theme: "dark",
    });
    expect(
      JSON.parse(window.localStorage.getItem(PREFERENCES_KEY) ?? "{}"),
    ).toMatchObject({ theme: "dark" });
  });

  it("picks up a change saved in another tab", () => {
    const { result } = renderHook(() => usePreferences());

    act(() => {
      window.localStorage.setItem(
        PREFERENCES_KEY,
        JSON.stringify({ ...DEFAULT_PREFERENCES, dateFormat: "iso" }),
      );
      window.dispatchEvent(new StorageEvent("storage"));
    });

    expect(result.current[0].dateFormat).toBe("iso");
  });

  it("keeps a change for this visit when the browser will not store it", () => {
    const setItem = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("QuotaExceededError");
      });
    const { result } = renderHook(() => usePreferences());

    act(() => result.current[1]({ shortcuts: false }));
    expect(result.current[0].shortcuts).toBe(false);

    setItem.mockRestore();
    act(() => result.current[1]({ shortcuts: true }));
    expect(result.current[0].shortcuts).toBe(true);
    expect(window.localStorage.getItem(PREFERENCES_KEY)).not.toBeNull();
  });
});
