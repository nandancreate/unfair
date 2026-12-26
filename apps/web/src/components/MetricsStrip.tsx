interface MetricsStripProps {
  total: number;
  confirmed: number;
  nextUp: string;
}

export function MetricsStrip({
  total,
  confirmed,
  nextUp,
}: MetricsStripProps) {
  return (
    <section
      aria-label="Key metrics"
      className="grid grid-cols-3 gap-px overflow-hidden rounded-sm border border-hairline bg-hairline dark:border-hairline-dark dark:bg-hairline-dark"
    >
      <div className="bg-surface px-4 py-3 dark:bg-surface-dark">
        <p className="font-mono text-[10px] uppercase tracking-widest text-faint dark:text-faint-dark">
          Total Drives
        </p>
        <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink sm:text-2xl dark:text-ink-dark">
          {total}
        </p>
      </div>

      <div className="bg-surface px-4 py-3 dark:bg-surface-dark">
        <p className="font-mono text-[10px] uppercase tracking-widest text-faint dark:text-faint-dark">
          Confirmed
        </p>
        <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink sm:text-2xl dark:text-ink-dark">
          {confirmed}
        </p>
      </div>

      <div className="bg-surface px-4 py-3 dark:bg-surface-dark">
        <p className="font-mono text-[10px] uppercase tracking-widest text-faint dark:text-faint-dark">
          Next Up
        </p>
        <p className="mt-1 truncate font-mono text-sm font-semibold tabular-nums text-ink sm:text-base dark:text-ink-dark">
          {nextUp}
        </p>
      </div>
    </section>
  );
}
