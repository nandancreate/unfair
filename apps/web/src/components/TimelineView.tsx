import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ArrowUp, Calendar, CalendarPlus, ExternalLink, Star } from "lucide-react";
import {
  buildGoogleCalendarUrl,
  downloadIcsFile,
  sanitizeHttpUrl,
  type Drive,
} from "@pc2027/shared";
import {
  MONTH_NAMES,
  formatDateParts,
  prefersReducedMotion,
} from "../lib/date";
import {
  CategoryBadge,
  DeadlineBadge,
  FlaggedBadge,
  StatusBadge,
} from "./Badges";
import { MonthPills } from "./MonthPills";

gsap.registerPlugin(useGSAP);

interface TimelineViewProps {
  drives: Drive[];
  savedIds: Set<string>;
  verifiedIds: Set<string>;
  todayIso: string;
  onSelectDrive: (drive: Drive) => void;
  onToggleSave: (id: string) => void;
  onToggleVerify: (id: string) => void;
  onNotify: (message: string) => void;
  onOpenAddModal: () => void;
}

export function TimelineView({
  drives,
  savedIds,
  verifiedIds,
  todayIso,
  onSelectDrive,
  onToggleSave,
  onToggleVerify,
  onNotify,
  onOpenAddModal,
}: TimelineViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const drivesByMonth = Array.from({ length: 12 }, () => [] as Drive[]);
  for (const drive of drives) {
    const monthIndex = Number(drive.date.slice(5, 7)) - 1;
    if (monthIndex >= 0 && monthIndex < 12) {
      drivesByMonth[monthIndex].push(drive);
    }
  }
  const monthCounts = drivesByMonth.map((m) => m.length);

  const animationKey = drives.map((d) => d.id).join("|");

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const rows = containerRef.current?.querySelectorAll(".timeline-row");
      if (!rows || rows.length === 0) return;

      gsap.from(rows, {
        y: 6,
        opacity: 0,
        duration: 0.2,
        stagger: { amount: Math.min(0.2, rows.length * 0.025) },
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    },
    { scope: containerRef, dependencies: [animationKey] }
  );

  function scrollToMonth(monthIndex: number) {
    const el = document.getElementById(`timeline-month-${monthIndex}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <div ref={containerRef} className="space-y-6">
      <MonthPills
        counts={monthCounts}
        disableEmpty
        onSelectMonth={scrollToMonth}
      />

      {drives.length === 0 ? (
        <div className="rounded-sm border border-dashed border-hairline bg-surface px-6 py-14 text-center dark:border-hairline-dark dark:bg-surface-dark">
          <p className="font-mono text-xs uppercase tracking-wider text-muted dark:text-muted-dark">
            No matching 2027 drives
          </p>
          <p className="mt-1.5 text-sm text-faint dark:text-faint-dark">
            Adjust your search or filters, or publish a drive for the 2027
            batch.
          </p>
          <button
            type="button"
            onClick={onOpenAddModal}
            className="mt-4 rounded-sm bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent dark:bg-ink-dark dark:text-ink dark:hover:bg-accent-dark dark:hover:text-ink-dark"
          >
            + Add 2027 Drive
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {drivesByMonth.map((monthDrives, monthIdx) => {
            if (monthDrives.length === 0) return null;
            return (
              <section
                key={MONTH_NAMES[monthIdx]}
                id={`timeline-month-${monthIdx}`}
                className="scroll-mt-24"
              >
                <div className="mb-2 flex items-baseline justify-between border-b border-hairline pb-2 dark:border-hairline-dark">
                  <h2 className="font-serif text-xl tracking-tight text-ink dark:text-ink-dark">
                    {MONTH_NAMES[monthIdx]}{" "}
                    <span className="font-mono text-xs font-normal text-faint dark:text-faint-dark">
                      2027
                    </span>
                  </h2>
                  <span className="font-mono text-[11px] text-muted tabular-nums dark:text-muted-dark">
                    {monthDrives.length}{" "}
                    {monthDrives.length === 1 ? "drive" : "drives"}
                  </span>
                </div>

                <div className="divide-y divide-hairline rounded-sm border border-hairline bg-surface dark:divide-hairline-dark dark:border-hairline-dark dark:bg-surface-dark">
                  {monthDrives.map((drive) => {
                    const dateInfo = formatDateParts(drive.date);
                    const isSaved = savedIds.has(drive.id);
                    const isVerified = verifiedIds.has(drive.id);
                    const safeLink = sanitizeHttpUrl(drive.link);

                    return (
                      <div
                        key={drive.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelectDrive(drive)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onSelectDrive(drive);
                          }
                        }}
                        className="timeline-row group flex flex-col gap-3 px-4 py-3.5 text-left transition-colors hover:bg-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-ink sm:flex-row sm:items-center sm:justify-between dark:hover:bg-subtle-dark dark:focus-visible:ring-ink-dark"
                      >
                        <div className="flex items-start gap-4 sm:items-center">
                          <div className="w-14 shrink-0 border-r border-hairline pr-3 font-mono tabular-nums dark:border-hairline-dark">
                            <div className="text-[10px] font-medium uppercase tracking-wider text-faint dark:text-faint-dark">
                              {dateInfo.monthShort}
                            </div>
                            <div className="text-xl font-semibold leading-tight tracking-tight text-ink dark:text-ink-dark">
                              {dateInfo.dayPadded}
                            </div>
                            <div className="text-[10px] text-muted dark:text-muted-dark">
                              {dateInfo.weekdayShort}
                            </div>
                          </div>

                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-xs font-semibold uppercase tracking-wide text-ink dark:text-ink-dark">
                                {drive.company}
                              </span>
                              <StatusBadge status={drive.status} />
                              <CategoryBadge category={drive.category} />
                              <FlaggedBadge flags={drive.flags} />
                              {drive.deadline && (
                                <DeadlineBadge
                                  deadline={drive.deadline}
                                  todayIso={todayIso}
                                />
                              )}
                            </div>

                            <p className="text-sm font-medium text-ink group-hover:underline group-hover:decoration-ink/30 group-hover:underline-offset-2 dark:text-ink-dark dark:group-hover:decoration-ink-dark/30">
                              {drive.title}
                            </p>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted dark:text-muted-dark">
                              {drive.ctc && (
                                <span className="font-mono text-[11px] font-medium text-ink tabular-nums dark:text-ink-dark">
                                  {drive.ctc}
                                </span>
                              )}
                              {drive.eligibility && (
                                <span className="truncate">
                                  {drive.eligibility}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div
                          className="flex shrink-0 items-center gap-1.5 self-end sm:self-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => onToggleVerify(drive.id)}
                            aria-label={`Verify ${drive.company} date`}
                            aria-pressed={isVerified}
                            className={`inline-flex items-center gap-1 rounded-sm border px-2.5 py-1.5 font-mono text-xs font-medium tabular-nums transition-colors ${
                              isVerified
                                ? "border-ink bg-ink text-canvas dark:border-ink-dark dark:bg-ink-dark dark:text-ink"
                                : "border-hairline bg-canvas text-ink hover:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:hover:border-ink-dark"
                            }`}
                          >
                            <ArrowUp className="h-3 w-3" />
                            <span>{drive.verifications}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onToggleSave(drive.id)}
                            aria-label={
                              isSaved
                                ? `Remove ${drive.company} from shortlist`
                                : `Shortlist ${drive.company}`
                            }
                            aria-pressed={isSaved}
                            className={`inline-flex items-center justify-center rounded-sm border p-1.5 transition-colors ${
                              isSaved
                                ? "border-accent bg-accent/10 text-accent dark:border-accent-dark dark:bg-accent-dark/15 dark:text-accent-dark"
                                : "border-hairline bg-canvas text-muted hover:border-ink hover:text-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-muted-dark dark:hover:border-ink-dark dark:hover:text-ink-dark"
                            }`}
                          >
                            <Star
                              className={`h-3.5 w-3.5 ${
                                isSaved ? "fill-accent dark:fill-accent-dark" : ""
                              }`}
                            />
                          </button>

                          <a
                            href={buildGoogleCalendarUrl(drive, "drive")}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Add to Google Calendar"
                            aria-label="Add to Google Calendar"
                            className="inline-flex items-center justify-center rounded-sm border border-hairline bg-canvas p-1.5 text-muted transition-colors hover:border-ink hover:text-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-muted-dark dark:hover:border-ink-dark dark:hover:text-ink-dark"
                          >
                            <Calendar className="h-3.5 w-3.5" />
                          </a>

                          <button
                            type="button"
                            title="Download .ics"
                            aria-label={`Download .ics for ${drive.company}`}
                            onClick={() => {
                              const slug =
                                drive.company
                                  .toLowerCase()
                                  .replace(/[^a-z0-9]+/g, "-")
                                  .replace(/^-+|-+$/g, "") || "drive";
                              downloadIcsFile(`${slug}-2027.ics`, [drive]);
                              onNotify(`Exported ${drive.company} .ics event.`);
                            }}
                            className="inline-flex items-center justify-center rounded-sm border border-hairline bg-canvas p-1.5 text-muted transition-colors hover:border-ink hover:text-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-muted-dark dark:hover:border-ink-dark dark:hover:text-ink-dark"
                          >
                            <CalendarPlus className="h-3.5 w-3.5" />
                          </button>

                          {safeLink && (
                            <a
                              href={safeLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open official career link"
                              aria-label={`Official link for ${drive.company}`}
                              className="inline-flex items-center justify-center rounded-sm border border-hairline bg-canvas p-1.5 text-muted transition-colors hover:border-ink hover:text-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-muted-dark dark:hover:border-ink-dark dark:hover:text-ink-dark"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
