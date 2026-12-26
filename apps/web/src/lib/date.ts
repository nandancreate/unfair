import { normalizeCompanyName, type Drive } from "@pc2027/shared";

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export const MONTH_SHORT = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
] as const;

export const WEEKDAYS_SHORT = [
  "SUN",
  "MON",
  "TUE",
  "WED",
  "THU",
  "FRI",
  "SAT",
] as const;

export function getLocalTodayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isoDateToUtcMs(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function diffCalendarDays(
  targetIso: string,
  referenceIso: string
): number {
  const msPerDay = 86_400_000;
  return Math.round(
    (isoDateToUtcMs(targetIso) - isoDateToUtcMs(referenceIso)) / msPerDay
  );
}

export interface DeadlineUrgency {
  kind: "none" | "closed" | "today" | "urgent" | "upcoming";
  label: string;
  daysLeft: number | null;
}

export function getDeadlineUrgency(
  deadline: string,
  todayIso: string = getLocalTodayIso()
): DeadlineUrgency {
  if (!deadline) {
    return { kind: "none", label: "", daysLeft: null };
  }
  const days = diffCalendarDays(deadline, todayIso);
  if (days < 0) {
    return { kind: "closed", label: "Reg. Closed", daysLeft: days };
  }
  if (days === 0) {
    return { kind: "today", label: "Closes today", daysLeft: 0 };
  }
  if (days <= 14) {
    return { kind: "urgent", label: `Closes in ${days}d`, daysLeft: days };
  }
  const [, m, d] = deadline.split("-").map(Number);
  return {
    kind: "upcoming",
    label: `Apply by ${MONTH_SHORT[m - 1]} ${String(d).padStart(2, "0")}`,
    daysLeft: days,
  };
}

export function formatDateParts(iso: string): {
  monthShort: string;
  dayPadded: string;
  weekdayShort: string;
  monthIndex: number;
  fullFormatted: string;
} {
  const [y, m, d] = iso.split("-").map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  return {
    monthShort: MONTH_SHORT[m - 1],
    dayPadded: String(d).padStart(2, "0"),
    weekdayShort: WEEKDAYS_SHORT[utcDate.getUTCDay()],
    monthIndex: m - 1,
    fullFormatted: `${MONTH_NAMES[m - 1]} ${d}, ${y}`,
  };
}

export function getMonthDaysMatrix(
  monthIndex: number,
  year = 2027
): {
  leadingBlanks: number;
  daysInMonth: number;
} {
  const firstDay = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return { leadingBlanks: firstDay, daysInMonth };
}

export function findPotentialDuplicates(
  companyInput: string,
  drives: Drive[]
): Drive[] {
  const query = normalizeCompanyName(companyInput);
  if (query.length < 2) return [];
  return drives.filter((d) => {
    const candidate = normalizeCompanyName(d.company);
    return (
      candidate === query ||
      candidate.includes(query) ||
      query.includes(candidate)
    );
  });
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
