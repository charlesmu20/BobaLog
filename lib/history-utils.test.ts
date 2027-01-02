import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Timestamp } from "firebase/firestore";
import type { LogEntry } from "@/lib/types";
import { calcStreak, toDateString } from "@/lib/history-utils";

function makeLog(date: string): LogEntry {
  return {
    id: date,
    brand: "test-brand",
    drink: "test-drink",
    size: null,
    amount: 0,
    date,
    note: "",
    createdAt: {} as unknown as Timestamp,
  };
}

describe("calcStreak", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns 0 when there are no logs at all", () => {
    expect(calcStreak([])).toBe(0);
  });

  it("returns 0 when neither today nor yesterday has a log", () => {
    const today = new Date(2024, 5, 10);
    vi.setSystemTime(today);
    const threeDaysAgo = new Date(2024, 5, 7);
    expect(calcStreak([makeLog(toDateString(threeDaysAgo))])).toBe(0);
  });

  it("counts a streak that includes today", () => {
    const today = new Date(2024, 5, 10);
    vi.setSystemTime(today);
    const logs = [0, 1, 2, 3].map((daysAgo) => {
      const d = new Date(today);
      d.setDate(d.getDate() - daysAgo);
      return makeLog(toDateString(d));
    });
    expect(calcStreak(logs)).toBe(4);
  });

  it("still counts a streak if today is missing but yesterday has a log", () => {
    const today = new Date(2024, 5, 10);
    vi.setSystemTime(today);
    const logs = [1, 2, 3].map((daysAgo) => {
      const d = new Date(today);
      d.setDate(d.getDate() - daysAgo);
      return makeLog(toDateString(d));
    });
    expect(calcStreak(logs)).toBe(3);
  });

  it("stops counting at the first gap", () => {
    const today = new Date(2024, 5, 10);
    vi.setSystemTime(today);
    // Today and yesterday logged, then a gap before day-3.
    const logs = [0, 1, 3].map((daysAgo) => {
      const d = new Date(today);
      d.setDate(d.getDate() - daysAgo);
      return makeLog(toDateString(d));
    });
    expect(calcStreak(logs)).toBe(2);
  });
});
