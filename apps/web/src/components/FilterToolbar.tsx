import type { RefObject } from "react";
import { Calendar, CalendarPlus, Copy, List, Search, Star, X } from "lucide-react";
import { CATEGORIES, STATUSES } from "@pc2027/shared";

interface FilterToolbarProps {
  searchInputRef: RefObject<HTMLInputElement | null>;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  statusFilter: string;
  onStatusChange: (status: string) => void;
  categoryFilter: string;
  onCategoryChange: (category: string) => void;
  savedOnly: boolean;
  savedCount: number;
  onToggleSavedOnly: () => void;
  viewMode: "timeline" | "grid";
  onViewModeChange: (view: "timeline" | "grid") => void;
  filteredCount: number;
  onExportIcs: () => void;
  onCopySchedule: () => void;
  onResetFilters: () => void;
}

export function FilterToolbar({
  searchInputRef,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusChange,
  categoryFilter,
  onCategoryChange,
  savedOnly,
  savedCount,
  onToggleSavedOnly,
  viewMode,
  onViewModeChange,
  filteredCount,
  onExportIcs,
  onCopySchedule,
  onResetFilters,
}: FilterToolbarProps) {
  const hasActiveFilters = Boolean(
    searchQuery.trim() || categoryFilter || statusFilter || savedOnly
  );

  return (
    <section
      aria-label="Filters and view controls"
      className="flex flex-col gap-3 rounded-sm border border-hairline bg-surface p-3 dark:border-hairline-dark dark:bg-surface-dark"
    >
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[210px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint dark:text-faint-dark" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search company, role, CTC, notes... ( / )"
              className="w-full rounded-sm border border-hairline bg-canvas py-1.5 pl-8 pr-7 text-xs text-ink outline-none transition-colors placeholder:text-faint focus:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:placeholder:text-faint-dark dark:focus:border-ink-dark"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink dark:text-muted-dark dark:hover:text-ink-dark"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => onStatusChange(e.target.value)}
            className="rounded-sm border border-hairline bg-canvas px-2.5 py-1.5 font-mono text-xs text-ink outline-none focus:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:focus:border-ink-dark"
          >
            <option value="">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="rounded-sm border border-hairline bg-canvas px-2.5 py-1.5 font-mono text-xs text-ink outline-none focus:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:focus:border-ink-dark"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onToggleSavedOnly}
            aria-pressed={savedOnly}
            className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1.5 font-mono text-xs font-medium tabular-nums transition-colors ${
              savedOnly
                ? "border-accent bg-accent/10 text-accent dark:border-accent-dark dark:bg-accent-dark/15 dark:text-accent-dark"
                : "border-hairline bg-canvas text-ink hover:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:hover:border-ink-dark"
            }`}
          >
            <Star
              className={`h-3.5 w-3.5 ${
                savedOnly ? "fill-accent text-accent dark:fill-accent-dark dark:text-accent-dark" : ""
              }`}
            />
            <span>Saved ({savedCount})</span>
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="font-mono text-[11px] text-muted underline underline-offset-2 hover:text-ink dark:text-muted-dark dark:hover:text-ink-dark"
            >
              Reset
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
          <div className="inline-flex rounded-sm border border-hairline bg-canvas p-0.5 dark:border-hairline-dark dark:bg-canvas-dark">
            <button
              type="button"
              onClick={() => onViewModeChange("timeline")}
              className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
                viewMode === "timeline"
                  ? "bg-ink text-canvas dark:bg-ink-dark dark:text-ink"
                  : "text-muted hover:text-ink dark:text-muted-dark dark:hover:text-ink-dark"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>Timeline</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange("grid")}
              className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
                viewMode === "grid"
                  ? "bg-ink text-canvas dark:bg-ink-dark dark:text-ink"
                  : "text-muted hover:text-ink dark:text-muted-dark dark:hover:text-ink-dark"
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>2027 Grid</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={filteredCount === 0}
              onClick={onExportIcs}
              className="inline-flex items-center gap-1.5 rounded-sm border border-hairline bg-canvas px-2.5 py-1.5 font-mono text-xs font-medium text-ink transition-colors hover:border-ink disabled:opacity-40 dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:hover:border-ink-dark"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              <span>Export .ics</span>
            </button>

            <button
              type="button"
              disabled={filteredCount === 0}
              onClick={onCopySchedule}
              className="inline-flex items-center gap-1.5 rounded-sm border border-hairline bg-canvas px-2.5 py-1.5 font-mono text-xs font-medium text-ink transition-colors hover:border-ink disabled:opacity-40 dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:hover:border-ink-dark"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
