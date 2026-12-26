import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CATEGORIES,
  STATUSES,
  downloadIcsFile,
  formatPlainTextSchedule,
} from "@pc2027/shared";
import {
  useDrivesQuery,
  useFlagDriveMutation,
  useVerifyDriveMutation,
} from "./lib/api";
import { formatDateParts, getLocalTodayIso } from "./lib/date";
import { useDarkTheme, useUserPreferences } from "./lib/storage";
import { AddDriveModal } from "./components/AddDriveModal";
import { CalendarGridView } from "./components/CalendarGridView";
import { DriveDetailModal } from "./components/DriveDetailModal";
import { FilterToolbar } from "./components/FilterToolbar";
import { Header } from "./components/Header";
import { MetricsStrip } from "./components/MetricsStrip";
import { TimelineView } from "./components/TimelineView";

function readInitialQuery() {
  const params = new URLSearchParams(window.location.search);
  const rawCategory = params.get("category") ?? "";
  const rawStatus = params.get("status") ?? "";
  const rawView = params.get("view");
  const rawSaved = params.get("saved");

  return {
    driveId: params.get("drive") ?? "",
    category: (CATEGORIES as readonly string[]).includes(rawCategory)
      ? rawCategory
      : "",
    status: (STATUSES as readonly string[]).includes(rawStatus)
      ? rawStatus
      : "",
    q: params.get("q") ?? "",
    view: (rawView === "grid" ? "grid" : "timeline") as "timeline" | "grid",
    savedOnly: rawSaved === "1" || rawSaved === "true",
  };
}

export function App() {
  const initial = useMemo(() => readInitialQuery(), []);

  const [viewMode, setViewMode] = useState<"timeline" | "grid">(initial.view);
  const [searchQuery, setSearchQuery] = useState(initial.q);
  const [categoryFilter, setCategoryFilter] = useState(initial.category);
  const [statusFilter, setStatusFilter] = useState(initial.status);
  const [savedOnly, setSavedOnly] = useState(initial.savedOnly);
  const [selectedDriveId, setSelectedDriveId] = useState(initial.driveId);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addInitialDate, setAddInitialDate] = useState<string | undefined>(
    undefined
  );
  const [toast, setToast] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const todayIso = useMemo(() => getLocalTodayIso(), []);

  const { isDark, toggleTheme } = useDarkTheme();
  const { prefs, toggleSaved, setPrefFlag } = useUserPreferences();

  const { data: drives = [], isLoading, isError, error, refetch } =
    useDrivesQuery();
  const verifyMutation = useVerifyDriveMutation();
  const flagMutation = useFlagDriveMutation();

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 3000);
  }, []);

  // Keyboard shortcut: "/" to focus search
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== "/") return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  // Sync URL query parameters (?drive=, ?category=, ?status=, ?q=, ?view=, ?saved=)
  useEffect(() => {
    const url = new URL(window.location.href);

    const setOrDelete = (key: string, val: string) => {
      if (val) url.searchParams.set(key, val);
      else url.searchParams.delete(key);
    };

    setOrDelete("drive", selectedDriveId);
    setOrDelete("category", categoryFilter);
    setOrDelete("status", statusFilter);
    setOrDelete("q", searchQuery.trim());
    setOrDelete("view", viewMode === "grid" ? "grid" : "");
    setOrDelete("saved", savedOnly ? "1" : "");

    const nextRelative = `${url.pathname}${url.search}`;
    const currentRelative = `${window.location.pathname}${window.location.search}`;
    if (nextRelative !== currentRelative) {
      window.history.replaceState(null, "", nextRelative);
    }
  }, [
    selectedDriveId,
    categoryFilter,
    statusFilter,
    searchQuery,
    viewMode,
    savedOnly,
  ]);

  const savedSet = useMemo(() => new Set(prefs.savedIds), [prefs.savedIds]);
  const verifiedSet = useMemo(
    () => new Set(prefs.verifiedIds),
    [prefs.verifiedIds]
  );
  const flaggedSet = useMemo(
    () => new Set(prefs.flaggedIds),
    [prefs.flaggedIds]
  );

  const filteredDrives = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return drives.filter((d) => {
      if (savedOnly && !savedSet.has(d.id)) return false;
      if (categoryFilter && d.category !== categoryFilter) return false;
      if (statusFilter && d.status !== statusFilter) return false;
      if (q) {
        const haystack = [
          d.company,
          d.title,
          d.category,
          d.ctc,
          d.eligibility,
          d.notes,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [drives, savedOnly, savedSet, categoryFilter, statusFilter, searchQuery]);

  const metrics = useMemo(() => {
    const confirmedCount = filteredDrives.filter(
      (d) => d.status === "Confirmed"
    ).length;
    const upcoming =
      filteredDrives.find((d) => d.date >= todayIso) ?? filteredDrives[0];
    const nextUpLabel = upcoming
      ? `${formatDateParts(upcoming.date).monthShort} ${
          formatDateParts(upcoming.date).dayPadded
        } · ${upcoming.company}`
      : "—";

    return {
      total: filteredDrives.length,
      confirmed: confirmedCount,
      nextUp: nextUpLabel,
    };
  }, [filteredDrives, todayIso]);

  const selectedDrive = useMemo(
    () => drives.find((d) => d.id === selectedDriveId) ?? null,
    [drives, selectedDriveId]
  );

  function handleToggleSave(id: string) {
    const nowSaved = toggleSaved(id);
    showToast(nowSaved ? "Added to shortlist." : "Removed from shortlist.");
  }

  async function handleToggleVerify(id: string) {
    const wasVerified = verifiedSet.has(id);
    const delta: 1 | -1 = wasVerified ? -1 : 1;
    setPrefFlag("verifiedIds", id, !wasVerified);

    try {
      await verifyMutation.mutateAsync({ id, delta });
    } catch (err) {
      setPrefFlag("verifiedIds", id, wasVerified);
      showToast(
        err instanceof Error ? err.message : "Could not update verification."
      );
    }
  }

  async function handleToggleFlag(id: string) {
    const wasFlagged = flaggedSet.has(id);
    const delta: 1 | -1 = wasFlagged ? -1 : 1;
    setPrefFlag("flaggedIds", id, !wasFlagged);

    try {
      const res = await flagMutation.mutateAsync({ id, delta });
      if (res.hidden) {
        setSelectedDriveId("");
        showToast("Drive hidden after reaching community flag threshold.");
      } else {
        showToast(
          wasFlagged ? "Outdated flag removed." : "Drive flagged as outdated."
        );
      }
    } catch (err) {
      setPrefFlag("flaggedIds", id, wasFlagged);
      showToast(err instanceof Error ? err.message : "Could not update flag.");
    }
  }

  async function handleCopyFilteredSchedule() {
    try {
      await navigator.clipboard.writeText(
        formatPlainTextSchedule(filteredDrives)
      );
      showToast(
        `Copied ${filteredDrives.length} ${
          filteredDrives.length === 1 ? "drive" : "drives"
        } to clipboard.`
      );
    } catch {
      showToast("Unable to access clipboard.");
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink dark:bg-canvas-dark dark:text-ink-dark">
      <Header
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onOpenAdd={() => {
          setAddInitialDate(undefined);
          setIsAddOpen(true);
        }}
      />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 pb-12 sm:px-6">
        <MetricsStrip
          total={metrics.total}
          confirmed={metrics.confirmed}
          nextUp={metrics.nextUp}
        />

        <FilterToolbar
          searchInputRef={searchInputRef}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
          categoryFilter={categoryFilter}
          onCategoryChange={setCategoryFilter}
          savedOnly={savedOnly}
          savedCount={prefs.savedIds.length}
          onToggleSavedOnly={() => setSavedOnly((v) => !v)}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          filteredCount={filteredDrives.length}
          onExportIcs={() => {
            downloadIcsFile("unfair-2027-index.ics", filteredDrives);
            showToast(`Exported ${filteredDrives.length} drives to .ics.`);
          }}
          onCopySchedule={handleCopyFilteredSchedule}
          onResetFilters={() => {
            setSearchQuery("");
            setCategoryFilter("");
            setStatusFilter("");
            setSavedOnly(false);
          }}
        />

        {isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-20 animate-pulse rounded-sm border border-hairline bg-surface dark:border-hairline-dark dark:bg-surface-dark"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-sm border border-accent/40 bg-accent/10 p-6 text-center text-sm text-accent dark:border-accent-dark/40 dark:text-accent-dark">
            <p>
              {error instanceof Error
                ? error.message
                : "Unable to load 2027 drives from API."}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 rounded-sm border border-accent/40 px-3 py-1.5 font-mono text-xs font-medium hover:bg-accent/10 dark:border-accent-dark/40"
            >
              Retry
            </button>
          </div>
        ) : viewMode === "timeline" ? (
          <TimelineView
            drives={filteredDrives}
            savedIds={savedSet}
            verifiedIds={verifiedSet}
            todayIso={todayIso}
            onSelectDrive={(d) => setSelectedDriveId(d.id)}
            onToggleSave={handleToggleSave}
            onToggleVerify={(id) => void handleToggleVerify(id)}
            onNotify={showToast}
            onOpenAddModal={() => {
              setAddInitialDate(undefined);
              setIsAddOpen(true);
            }}
          />
        ) : (
          <CalendarGridView
            drives={filteredDrives}
            todayIso={todayIso}
            onSelectDrive={(d) => setSelectedDriveId(d.id)}
            onSelectEmptyDate={(dateIso) => {
              setAddInitialDate(dateIso);
              setIsAddOpen(true);
            }}
          />
        )}
      </main>

      {isAddOpen && (
        <AddDriveModal
          key={addInitialDate ?? "new-drive"}
          initialDate={addInitialDate}
          existingDrives={drives}
          onClose={() => setIsAddOpen(false)}
          onCreated={(created) => {
            setPrefFlag("verifiedIds", created.id, true);
            showToast(`Published ${created.company} (${created.date}).`);
          }}
          onOpenExisting={(existing) => setSelectedDriveId(existing.id)}
        />
      )}

      {selectedDrive && (
        <DriveDetailModal
          drive={selectedDrive}
          isSaved={savedSet.has(selectedDrive.id)}
          isVerified={verifiedSet.has(selectedDrive.id)}
          isFlagged={flaggedSet.has(selectedDrive.id)}
          todayIso={todayIso}
          onClose={() => setSelectedDriveId("")}
          onToggleSave={handleToggleSave}
          onToggleVerify={(id) => void handleToggleVerify(id)}
          onToggleFlag={(id) => void handleToggleFlag(id)}
          onNotify={showToast}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-sm border border-hairline bg-ink px-3.5 py-2 font-mono text-xs text-canvas dark:border-hairline-dark dark:bg-ink-dark dark:text-ink"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
