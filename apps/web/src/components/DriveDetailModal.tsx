import { useEffect, useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import {
  ArrowUp,
  Calendar,
  CalendarPlus,
  Copy,
  ExternalLink,
  Flag,
  Share2,
  Star,
  X,
} from "lucide-react";
import {
  buildGoogleCalendarUrl,
  downloadIcsFile,
  formatPlainTextSchedule,
  sanitizeHttpUrl,
  type Drive,
} from "@pc2027/shared";
import { formatDateParts, prefersReducedMotion } from "../lib/date";
import {
  CategoryBadge,
  DeadlineBadge,
  FlaggedBadge,
  StatusBadge,
} from "./Badges";

gsap.registerPlugin(useGSAP);

interface DriveDetailModalProps {
  drive: Drive;
  isSaved: boolean;
  isVerified: boolean;
  isFlagged: boolean;
  todayIso: string;
  onClose: () => void;
  onToggleSave: (id: string) => void;
  onToggleVerify: (id: string) => void;
  onToggleFlag: (id: string) => void;
  onNotify: (message: string) => void;
}

export function DriveDetailModal({
  drive,
  isSaved,
  isVerified,
  isFlagged,
  todayIso,
  onClose,
  onToggleSave,
  onToggleVerify,
  onToggleFlag,
  onNotify,
}: DriveDetailModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion() || !panelRef.current) return;
      gsap.fromTo(
        panelRef.current,
        { scale: 0.98, opacity: 0 },
        {
          scale: 1,
          opacity: 1,
          duration: 0.18,
          ease: "power2.out",
          clearProps: "transform,opacity",
        }
      );
    },
    { scope: panelRef, dependencies: [drive.id] }
  );

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const dateInfo = formatDateParts(drive.date);
  const safeLink = sanitizeHttpUrl(drive.link);

  async function handleCopyText() {
    try {
      await navigator.clipboard.writeText(formatPlainTextSchedule([drive]));
      onNotify("Drive schedule copied to clipboard.");
    } catch {
      onNotify("Unable to access clipboard.");
    }
  }

  async function handleShareLink() {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("drive", drive.id);
      await navigator.clipboard.writeText(url.toString());
      onNotify("Direct drive link copied.");
    } catch {
      onNotify("Unable to copy share link.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-drive-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-sm border border-hairline bg-canvas dark:border-hairline-dark dark:bg-surface-dark"
      >
        <div className="flex items-start justify-between gap-4 border-b border-hairline px-5 py-4 dark:border-hairline-dark">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-muted dark:text-muted-dark">
                {drive.company}
              </span>
              <StatusBadge status={drive.status} />
              <CategoryBadge category={drive.category} />
              <FlaggedBadge flags={drive.flags} />
            </div>
            <h2
              id="detail-drive-title"
              className="mt-1.5 font-serif text-2xl leading-snug tracking-tight text-ink dark:text-ink-dark"
            >
              {drive.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drive details"
            className="rounded-sm p-1.5 text-muted transition-colors hover:bg-subtle hover:text-ink dark:text-muted-dark dark:hover:bg-subtle-dark dark:hover:text-ink-dark"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {drive.flags >= 3 && (
            <div className="rounded-sm border border-accent/40 bg-accent/10 px-3 py-2 text-xs text-accent dark:border-accent-dark/40 dark:text-accent-dark">
              Flagged by {drive.flags} students as potentially outdated or
              inaccurate. Double-check the official portal before applying.
            </div>
          )}

          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-hairline bg-hairline dark:border-hairline-dark dark:bg-hairline-dark">
            <div className="bg-surface p-3 dark:bg-canvas-dark">
              <p className="font-mono text-[10px] uppercase tracking-wider text-faint dark:text-faint-dark">
                Drive / Exam Date
              </p>
              <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-ink dark:text-ink-dark">
                {dateInfo.fullFormatted}
              </p>
              <p className="font-mono text-[11px] text-muted dark:text-muted-dark">
                {dateInfo.weekdayShort} · {drive.date}
              </p>
            </div>

            <div className="bg-surface p-3 dark:bg-canvas-dark">
              <p className="font-mono text-[10px] uppercase tracking-wider text-faint dark:text-faint-dark">
                Registration Deadline
              </p>
              <div className="mt-1">
                {drive.deadline ? (
                  <div className="space-y-1">
                    <DeadlineBadge
                      deadline={drive.deadline}
                      todayIso={todayIso}
                    />
                    <p className="font-mono text-[11px] text-muted tabular-nums dark:text-muted-dark">
                      {drive.deadline}
                    </p>
                  </div>
                ) : (
                  <p className="font-mono text-xs text-faint dark:text-faint-dark">
                    Not specified
                  </p>
                )}
              </div>
            </div>

            <div className="bg-surface p-3 dark:bg-canvas-dark">
              <p className="font-mono text-[10px] uppercase tracking-wider text-faint dark:text-faint-dark">
                Package (CTC)
              </p>
              <p className="mt-1 font-mono text-sm font-medium tabular-nums text-ink dark:text-ink-dark">
                {drive.ctc || "—"}
              </p>
            </div>

            <div className="bg-surface p-3 dark:bg-canvas-dark">
              <p className="font-mono text-[10px] uppercase tracking-wider text-faint dark:text-faint-dark">
                Community Trust
              </p>
              <p className="mt-1 font-mono text-sm font-medium tabular-nums text-ink dark:text-ink-dark">
                ▲ {drive.verifications} verified
              </p>
            </div>
          </div>

          {drive.eligibility && (
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-faint dark:text-faint-dark">
                Eligibility
              </p>
              <p className="mt-1 text-sm text-ink dark:text-ink-dark">
                {drive.eligibility}
              </p>
            </div>
          )}

          {drive.notes && (
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-faint dark:text-faint-dark">
                Exam Pattern & Notes
              </p>
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-muted dark:text-muted-dark">
                {drive.notes}
              </p>
            </div>
          )}

          <div className="space-y-2">
            <a
              href={buildGoogleCalendarUrl(drive, "drive")}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-sm bg-ink px-4 py-2.5 text-xs font-medium text-canvas transition-colors hover:bg-accent dark:bg-ink-dark dark:text-ink dark:hover:bg-accent-dark dark:hover:text-ink-dark"
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>Add to Google Calendar</span>
            </a>

            {drive.deadline && (
              <a
                href={buildGoogleCalendarUrl(drive, "deadline")}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-1.5 rounded-sm border border-hairline bg-surface px-4 py-2 font-mono text-[11px] font-medium text-ink transition-colors hover:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:hover:border-ink-dark"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-accent dark:text-accent-dark" />
                <span>Add Apply-By Deadline to Google Calendar</span>
              </a>
            )}

            {safeLink && (
              <a
                href={safeLink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-sm border border-hairline bg-surface px-4 py-2 text-xs font-medium text-ink transition-colors hover:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:hover:border-ink-dark"
              >
                <span>Open Official Portal</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 border-t border-hairline pt-4 sm:grid-cols-3 dark:border-hairline-dark">
            <button
              type="button"
              onClick={() => onToggleVerify(drive.id)}
              className={`flex items-center justify-center gap-1.5 rounded-sm border px-3 py-2 font-mono text-xs font-medium tabular-nums transition-colors ${
                isVerified
                  ? "border-ink bg-ink text-canvas dark:border-ink-dark dark:bg-ink-dark dark:text-ink"
                  : "border-hairline bg-surface text-ink hover:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:hover:border-ink-dark"
              }`}
            >
              <ArrowUp className="h-3.5 w-3.5" />
              <span>Verify ({drive.verifications})</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSave(drive.id)}
              className={`flex items-center justify-center gap-1.5 rounded-sm border px-3 py-2 font-mono text-xs font-medium transition-colors ${
                isSaved
                  ? "border-accent bg-accent/10 text-accent dark:border-accent-dark dark:bg-accent-dark/15 dark:text-accent-dark"
                  : "border-hairline bg-surface text-ink hover:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:hover:border-ink-dark"
              }`}
            >
              <Star
                className={`h-3.5 w-3.5 ${
                  isSaved ? "fill-accent dark:fill-accent-dark" : ""
                }`}
              />
              <span>{isSaved ? "Saved" : "Shortlist"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const slug =
                  drive.company
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-+|-+$/g, "") || "drive";
                downloadIcsFile(`${slug}-2027.ics`, [drive]);
                onNotify("Downloaded .ics calendar file.");
              }}
              className="flex items-center justify-center gap-1.5 rounded-sm border border-hairline bg-surface px-3 py-2 font-mono text-xs font-medium text-ink transition-colors hover:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:hover:border-ink-dark"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              <span>Download .ics</span>
            </button>

            <button
              type="button"
              onClick={handleCopyText}
              className="flex items-center justify-center gap-1.5 rounded-sm border border-hairline bg-surface px-3 py-2 font-mono text-xs font-medium text-ink transition-colors hover:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:hover:border-ink-dark"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy Text</span>
            </button>

            <button
              type="button"
              onClick={handleShareLink}
              className="flex items-center justify-center gap-1.5 rounded-sm border border-hairline bg-surface px-3 py-2 font-mono text-xs font-medium text-ink transition-colors hover:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:hover:border-ink-dark"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Share Link</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleFlag(drive.id)}
              className={`flex items-center justify-center gap-1.5 rounded-sm border px-3 py-2 font-mono text-xs font-medium tabular-nums transition-colors ${
                isFlagged
                  ? "border-accent bg-accent/10 text-accent dark:border-accent-dark dark:bg-accent-dark/15 dark:text-accent-dark"
                  : "border-hairline bg-surface text-muted hover:border-ink hover:text-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-muted-dark dark:hover:border-ink-dark dark:hover:text-ink-dark"
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              <span>
                {isFlagged ? `Flagged (${drive.flags})` : "Flag Outdated"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
