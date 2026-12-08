import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useToday } from "./use-today";

afterEach(() => {
  vi.useRealTimers();
});

describe("useToday", () => {
  it("gives the local day and moves on to the next one after midnight", () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 5, 23, 59, 30) });
    const { result } = renderHook(() => useToday());

    expect(result.current).toBe("2026-12-05");

    act(() => {
      vi.advanceTimersByTime(31_000);
    });

    expect(result.current).toBe("2026-12-06");
  });

  it("checks the day again when the tab becomes visible", () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 5, 12) });
    const { result } = renderHook(() => useToday());

    act(() => {
      vi.setSystemTime(new Date(2026, 11, 7, 9));
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(result.current).toBe("2026-12-07");
  });
});
