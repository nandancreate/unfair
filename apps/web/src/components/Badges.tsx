import { Flag } from "lucide-react";
import type { DriveCategory, DriveStatus } from "@pc2027/shared";
import { getDeadlineUrgency } from "../lib/date";

const STATUS_STYLES: Record<
  DriveStatus,
  { badge: string; dot: string }
> = {
  Confirmed: {
    badge:
      "border-hairline bg-subtle text-ink dark:border-hairline-dark dark:bg-subtle-dark dark:text-ink-dark",
    dot: "bg-ink dark:bg-ink-dark",
  },
  Rolling: {
    badge:
      "border-hairline bg-surface text-ink dark:border-hairline-dark dark:bg-surface-dark dark:text-ink-dark",
    dot: "border border-ink bg-transparent dark:border-ink-dark",
  },
  Expected: {
    badge:
      "border-dashed border-hairline bg-surface text-muted dark:border-hairline-dark dark:bg-surface-dark dark:text-muted-dark",
    dot: "border border-dashed border-muted bg-transparent dark:border-muted-dark",
  },
  Watchlist: {
    badge:
      "border-dashed border-hairline bg-surface text-muted dark:border-hairline-dark dark:bg-surface-dark dark:text-muted-dark",
    dot: "border border-dashed border-muted bg-transparent dark:border-muted-dark",
  },
};

export function StatusBadge({ status }: { status: DriveStatus }) {
  const style = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm border px-1.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider tabular-nums ${style.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {status}
    </span>
  );
}

export function CategoryBadge({ category }: { category: DriveCategory }) {
  return (
    <span className="inline-flex items-center rounded-sm border border-hairline bg-surface px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted dark:border-hairline-dark dark:bg-surface-dark dark:text-muted-dark">
      {category}
    </span>
  );
}

export function DeadlineBadge({
  deadline,
  todayIso,
}: {
  deadline: string;
  todayIso?: string;
}) {
  const urgency = getDeadlineUrgency(deadline, todayIso);
  if (urgency.kind === "none") return null;

  if (urgency.kind === "closed") {
    return (
      <span className="inline-flex items-center rounded-sm border border-hairline px-1.5 py-0.5 font-mono text-[11px] text-faint line-through tabular-nums dark:border-hairline-dark dark:text-faint-dark">
        {urgency.label}
      </span>
    );
  }

  if (urgency.kind === "today" || urgency.kind === "urgent") {
    return (
      <span className="inline-flex items-center rounded-sm border border-accent/40 bg-accent/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-accent tabular-nums dark:border-accent-dark/40 dark:bg-accent-dark/15 dark:text-accent-dark">
        {urgency.label}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center rounded-sm border border-hairline px-1.5 py-0.5 font-mono text-[11px] text-muted tabular-nums dark:border-hairline-dark dark:text-muted-dark">
      {urgency.label}
    </span>
  );
}

export function FlaggedBadge({ flags }: { flags: number }) {
  if (flags < 3) return null;
  return (
    <span
      title={`${flags} community outdated flags`}
      className="inline-flex items-center gap-1 rounded-sm border border-accent/40 bg-accent/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-accent tabular-nums dark:border-accent-dark/40 dark:bg-accent-dark/15 dark:text-accent-dark"
    >
      <Flag className="h-2.5 w-2.5" />
      Flagged
    </span>
  );
}
