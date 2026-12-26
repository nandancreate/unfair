import { MONTH_SHORT } from "../lib/date";

interface MonthPillsProps {
  counts: number[];
  activeMonth?: number;
  disableEmpty?: boolean;
  onSelectMonth: (monthIndex: number) => void;
}

export function MonthPills({
  counts,
  activeMonth,
  disableEmpty = false,
  onSelectMonth,
}: MonthPillsProps) {
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
      {MONTH_SHORT.map((short, idx) => {
        const count = counts[idx] ?? 0;
        const isActive = activeMonth === idx;
        const isDisabled = disableEmpty && count === 0;

        return (
          <button
            key={short}
            type="button"
            disabled={isDisabled}
            onClick={() => onSelectMonth(idx)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-sm border px-2.5 py-1.5 font-mono text-[11px] font-medium tabular-nums transition-colors ${
              isActive
                ? "border-ink bg-ink text-canvas dark:border-ink-dark dark:bg-ink-dark dark:text-ink"
                : isDisabled
                ? "cursor-default border-hairline/60 bg-transparent text-faint dark:border-hairline-dark/60 dark:text-faint-dark"
                : "border-hairline bg-surface text-ink hover:border-ink dark:border-hairline-dark dark:bg-surface-dark dark:text-ink-dark dark:hover:border-ink-dark"
            }`}
          >
            <span>{short}</span>
            <span
              className={
                isActive
                  ? "opacity-75"
                  : count > 0
                  ? "text-muted dark:text-muted-dark"
                  : "text-faint dark:text-faint-dark"
              }
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
