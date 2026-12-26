import { useMemo, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { Drive } from "@pc2027/shared";
import {
  MONTH_NAMES,
  WEEKDAYS_SHORT,
  getMonthDaysMatrix,
  prefersReducedMotion,
} from "../lib/date";
import { MonthPills } from "./MonthPills";

gsap.registerPlugin(useGSAP);

interface CalendarGridViewProps {
  drives: Drive[];
  todayIso: string;
  onSelectDrive: (drive: Drive) => void;
  onSelectEmptyDate: (dateIso: string) => void;
}

export function CalendarGridView({
  drives,
  todayIso,
  onSelectDrive,
  onSelectEmptyDate,
}: CalendarGridViewProps) {
  const [monthIndex, setMonthIndex] = useState<number>(0);
  const gridRef = useRef<HTMLDivElement>(null);

  const drivesByDate = useMemo(() => {
    const map = new Map<string, Drive[]>();
    for (const d of drives) {
      const list = map.get(d.date) ?? [];
      list.push(d);
      map.set(d.date, list);
    }
    return map;
  }, [drives]);

  const monthCounts = useMemo(() => {
    const counts = new Array<number>(12).fill(0);
    for (const d of drives) {
      const m = Number(d.date.slice(5, 7)) - 1;
      if (m >= 0 && m < 12) counts[m] += 1;
    }
    return counts;
  }, [drives]);

  useGSAP(
    () => {
      if (prefersReducedMotion() || !gridRef.current) return;
      gsap.from(gridRef.current, {
        y: 6,
        opacity: 0,
        duration: 0.2,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    },
    { scope: gridRef, dependencies: [monthIndex] }
  );

  const { leadingBlanks, daysInMonth } = getMonthDaysMatrix(monthIndex, 2027);
  const totalCells = Math.ceil((leadingBlanks + daysInMonth) / 7) * 7;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={monthIndex === 0}
            onClick={() => setMonthIndex((m) => Math.max(0, m - 1))}
            aria-label="Previous month"
            className="rounded-sm border border-hairline bg-surface p-1.5 text-ink transition-colors hover:border-ink disabled:opacity-35 dark:border-hairline-dark dark:bg-surface-dark dark:text-ink-dark dark:hover:border-ink-dark"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h2 className="min-w-[165px] text-center font-serif text-xl tracking-tight text-ink dark:text-ink-dark">
            {MONTH_NAMES[monthIndex]}{" "}
            <span className="font-mono text-xs font-normal text-faint dark:text-faint-dark">
              2027
            </span>
          </h2>
          <button
            type="button"
            disabled={monthIndex === 11}
            onClick={() => setMonthIndex((m) => Math.min(11, m + 1))}
            aria-label="Next month"
            className="rounded-sm border border-hairline bg-surface p-1.5 text-ink transition-colors hover:border-ink disabled:opacity-35 dark:border-hairline-dark dark:bg-surface-dark dark:text-ink-dark dark:hover:border-ink-dark"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <MonthPills
          counts={monthCounts}
          activeMonth={monthIndex}
          onSelectMonth={setMonthIndex}
        />
      </div>

      <p className="font-mono text-[11px] text-faint dark:text-faint-dark">
        Tip: Click a drive chip for details, or click any date cell to add a
        drive on that date.
      </p>

      <div
        ref={gridRef}
        className="overflow-x-auto rounded-sm border border-hairline bg-surface dark:border-hairline-dark dark:bg-surface-dark"
      >
        <div className="min-w-[680px]">
          <div className="grid grid-cols-7 border-b border-hairline bg-subtle dark:border-hairline-dark dark:bg-subtle-dark">
            {WEEKDAYS_SHORT.map((day) => (
              <div
                key={day}
                className="border-r border-hairline px-2.5 py-2 font-mono text-[11px] font-medium tracking-wider text-muted last:border-r-0 dark:border-hairline-dark dark:text-muted-dark"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {Array.from({ length: totalCells }, (_, idx) => {
              const dayNum = idx - leadingBlanks + 1;
              const isValidDay = dayNum >= 1 && dayNum <= daysInMonth;
              const hasBottomBorder = idx < totalCells - 7;

              if (!isValidDay) {
                return (
                  <div
                    key={`blank-${idx}`}
                    className={`min-h-[108px] ${
                      hasBottomBorder ? "border-b" : ""
                    } border-r border-hairline bg-subtle/50 last:border-r-0 dark:border-hairline-dark dark:bg-subtle-dark/40`}
                  />
                );
              }

              const mm = String(monthIndex + 1).padStart(2, "0");
              const dd = String(dayNum).padStart(2, "0");
              const dateIso = `2027-${mm}-${dd}`;
              const cellDrives = drivesByDate.get(dateIso) ?? [];
              const isToday = dateIso === todayIso;

              return (
                <div
                  key={dateIso}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectEmptyDate(dateIso)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectEmptyDate(dateIso);
                    }
                  }}
                  className={`group relative flex min-h-[108px] cursor-pointer flex-col ${
                    hasBottomBorder ? "border-b" : ""
                  } border-r border-hairline p-2 text-left transition-colors hover:bg-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink dark:border-hairline-dark dark:hover:bg-subtle-dark dark:focus-visible:ring-ink-dark [&:nth-child(7n)]:border-r-0`}
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <span
                      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-sm px-1 font-mono text-[11px] font-medium tabular-nums ${
                        isToday
                          ? "bg-accent text-canvas dark:bg-accent-dark"
                          : "text-muted dark:text-muted-dark"
                      }`}
                    >
                      {dayNum}
                    </span>
                    <span
                      aria-hidden="true"
                      className="rounded-sm p-0.5 text-faint opacity-0 transition-opacity group-hover:opacity-100 dark:text-faint-dark"
                    >
                      <Plus className="h-3 w-3" />
                    </span>
                  </div>

                  <div className="space-y-1">
                    {cellDrives.map((drive) => {
                      const dotClass =
                        drive.flags >= 3
                          ? "bg-accent dark:bg-accent-dark"
                          : drive.status === "Confirmed"
                          ? "bg-ink dark:bg-ink-dark"
                          : drive.status === "Rolling"
                          ? "border border-ink bg-transparent dark:border-ink-dark"
                          : "border border-dashed border-muted bg-transparent dark:border-muted-dark";

                      const isMutedChip =
                        drive.flags < 3 &&
                        (drive.status === "Watchlist" ||
                          drive.status === "Expected");

                      return (
                        <button
                          key={drive.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectDrive(drive);
                          }}
                          className={`flex w-full items-center gap-1.5 rounded-sm border px-1.5 py-1 text-left transition-colors ${
                            drive.flags >= 3
                              ? "border-accent/40 bg-accent/10 text-accent hover:bg-accent/15 dark:border-accent-dark/40 dark:bg-accent-dark/15 dark:text-accent-dark"
                              : isMutedChip
                              ? "border-dashed border-hairline bg-canvas text-muted hover:border-ink hover:text-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-muted-dark dark:hover:border-ink-dark dark:hover:text-ink-dark"
                              : "border-hairline bg-canvas text-ink hover:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:hover:border-ink-dark"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`}
                          />
                          <span className="truncate font-mono text-[11px] font-medium">
                            {drive.company}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
