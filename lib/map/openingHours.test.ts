import { describe, expect, it } from "vitest";
import { getTodayHoursLabel, isCurrentlyOpen } from "./openingHours";

describe("isCurrentlyOpen", () => {
  it("returns null when there is no opening-hours data", () => {
    expect(isCurrentlyOpen(undefined)).toBeNull();
    expect(isCurrentlyOpen([])).toBeNull();
  });

  it("treats a period with no close time as always open", () => {
    const periods = [{ open: { day: 1, hour: 0, minute: 0 } }];
    // Tuesday, a day the period doesn't even claim to cover - still open.
    const now = new Date(2024, 0, 2, 15, 0);
    expect(isCurrentlyOpen(periods, now)).toBe(true);
  });

  it("matches a normal same-day window and rejects times outside it", () => {
    // Monday 09:00-21:00 (2024-01-01 is a Monday).
    const periods = [
      { open: { day: 1, hour: 9, minute: 0 }, close: { day: 1, hour: 21, minute: 0 } },
    ];
    expect(isCurrentlyOpen(periods, new Date(2024, 0, 1, 10, 0))).toBe(true);
    expect(isCurrentlyOpen(periods, new Date(2024, 0, 1, 22, 0))).toBe(false);
    // Same hour, wrong day entirely.
    expect(isCurrentlyOpen(periods, new Date(2024, 0, 2, 10, 0))).toBe(false);
  });

  it("handles a period that crosses midnight within the same weekday pair", () => {
    // Friday 22:00 - Saturday 02:00 (2024-01-05 is a Friday).
    const periods = [
      { open: { day: 5, hour: 22, minute: 0 }, close: { day: 6, hour: 2, minute: 0 } },
    ];
    expect(isCurrentlyOpen(periods, new Date(2024, 0, 5, 23, 0))).toBe(true);
    expect(isCurrentlyOpen(periods, new Date(2024, 0, 6, 1, 0))).toBe(true);
    expect(isCurrentlyOpen(periods, new Date(2024, 0, 6, 3, 0))).toBe(false);
    expect(isCurrentlyOpen(periods, new Date(2024, 0, 5, 20, 0))).toBe(false);
  });

  it("handles a period that wraps across the week boundary (Saturday night into Sunday)", () => {
    // Saturday 23:00 - Sunday 02:00.
    const periods = [
      { open: { day: 6, hour: 23, minute: 0 }, close: { day: 0, hour: 2, minute: 0 } },
    ];
    // 2024-01-07 is a Sunday, just after midnight.
    expect(isCurrentlyOpen(periods, new Date(2024, 0, 7, 1, 0))).toBe(true);
    // Sunday afternoon, well past the window.
    expect(isCurrentlyOpen(periods, new Date(2024, 0, 7, 12, 0))).toBe(false);
  });

  it("returns true if any one of several periods is currently open", () => {
    const periods = [
      { open: { day: 1, hour: 9, minute: 0 }, close: { day: 1, hour: 12, minute: 0 } },
      { open: { day: 1, hour: 14, minute: 0 }, close: { day: 1, hour: 21, minute: 0 } },
    ];
    expect(isCurrentlyOpen(periods, new Date(2024, 0, 1, 15, 0))).toBe(true);
    expect(isCurrentlyOpen(periods, new Date(2024, 0, 1, 13, 0))).toBe(false);
  });
});

describe("getTodayHoursLabel", () => {
  it("returns null when there is no data", () => {
    expect(getTodayHoursLabel(undefined)).toBeNull();
    expect(getTodayHoursLabel([])).toBeNull();
  });

  it("finds the line matching today's weekday label", () => {
    const lines = [
      "星期一: 09:00–21:00",
      "星期二: 09:00–21:00",
      "星期三: 公休",
    ];
    // 2024-01-02 is a Tuesday.
    expect(getTodayHoursLabel(lines, new Date(2024, 0, 2))).toBe("星期二: 09:00–21:00");
  });

  it("returns null when no line matches today's weekday", () => {
    const lines = ["星期一: 09:00–21:00"];
    // 2024-01-02 is a Tuesday - no matching line.
    expect(getTodayHoursLabel(lines, new Date(2024, 0, 2))).toBeNull();
  });
});
