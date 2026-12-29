type OpeningHoursPoint = { day: number; hour: number; minute: number };
type OpeningHoursPeriod = { open: OpeningHoursPoint; close?: OpeningHoursPoint | null };

const MINUTES_PER_WEEK = 7 * 24 * 60;

function toWeekMinutes(point: OpeningHoursPoint) {
  return point.day * 1440 + point.hour * 60 + point.minute;
}

export function isCurrentlyOpen(
  periods: OpeningHoursPeriod[] | undefined,
  now: Date = new Date()
): boolean | null {
  if (!periods || periods.length === 0) return null;

  const nowMinutes = now.getDay() * 1440 + now.getHours() * 60 + now.getMinutes();

  return periods.some((period) => {
    if (!period.close) return true; // 沒有結束時間,當作24小時營業

    const openMinutes = toWeekMinutes(period.open);
    let closeMinutes = toWeekMinutes(period.close);

    if (closeMinutes < openMinutes) {
      closeMinutes += MINUTES_PER_WEEK;
    }

    return (
      (nowMinutes >= openMinutes && nowMinutes <= closeMinutes) ||
      (nowMinutes + MINUTES_PER_WEEK >= openMinutes && nowMinutes + MINUTES_PER_WEEK <= closeMinutes)
    );
  });
}

const WEEKDAY_LABELS = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];

export function getTodayHoursLabel(
  weekdayDescriptions: string[] | undefined,
  now: Date = new Date()
): string | null {
  if (!weekdayDescriptions || weekdayDescriptions.length === 0) return null;
  const todayLabel = WEEKDAY_LABELS[now.getDay()];
  return weekdayDescriptions.find((line) => line.startsWith(todayLabel)) ?? null;
}
