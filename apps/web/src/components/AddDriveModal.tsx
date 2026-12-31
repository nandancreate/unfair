import { useEffect, useMemo, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { AlertTriangle, X } from "lucide-react";
import {
  CATEGORIES,
  CreateDriveSchema,
  STATUSES,
  type Drive,
  type DriveCategory,
  type DriveStatus,
} from "@pc2027/shared";
import { findPotentialDuplicates, prefersReducedMotion } from "../lib/date";
import { useCreateDriveMutation } from "../lib/api";

gsap.registerPlugin(useGSAP);

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          action?: string;
          callback: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
          size?: "invisible" | "compact" | "normal" | "flexible";
          theme?: "light" | "dark" | "auto";
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

interface AddDriveModalProps {
  initialDate?: string;
  existingDrives: Drive[];
  onClose: () => void;
  onCreated: (drive: Drive) => void;
  onOpenExisting: (drive: Drive) => void;
}

const TURNSTILE_SITE_KEY =
  (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined)?.trim() || "";

export function AddDriveModal({
  initialDate,
  existingDrives,
  onClose,
  onCreated,
  onOpenExisting,
}: AddDriveModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const turnstileRef = useRef<HTMLDivElement>(null);

  const [company, setCompany] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(initialDate || "2027-01-20");
  const [deadline, setDeadline] = useState("");
  const [category, setCategory] = useState<DriveCategory>("Mass Hiring");
  const [status, setStatus] = useState<DriveStatus>("Expected");
  const [ctc, setCtc] = useState("");
  const [eligibility, setEligibility] = useState("");
  const [link, setLink] = useState("");
  const [notes, setNotes] = useState("");
  const [turnstileToken, setTurnstileToken] = useState(
    TURNSTILE_SITE_KEY ? "" : "dev-bypass"
  );
  const [formError, setFormError] = useState<string | null>(null);

  const createMutation = useCreateDriveMutation();

  useGSAP(
    () => {
      if (prefersReducedMotion() || !panelRef.current) return;
      gsap.fromTo(
        panelRef.current,
        { scale: 0.97, opacity: 0 },
        {
          scale: 1,
          opacity: 1,
          duration: 0.2,
          ease: "power2.out",
          clearProps: "transform,opacity",
        }
      );
    },
    { scope: panelRef }
  );

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !turnstileRef.current) return;
    let widgetId: string | undefined;
    let cancelled = false;

    const renderWidget = () => {
      if (cancelled || !turnstileRef.current || !window.turnstile) return;
      widgetId = window.turnstile.render(turnstileRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        action: "create_drive",
        size: "normal",
        theme: document.documentElement.classList.contains("dark")
          ? "dark"
          : "light",
        callback: (token) => setTurnstileToken(token),
        "expired-callback": () => setTurnstileToken(""),
        "error-callback": () => {
          setTurnstileToken("");
          setFormError(
            "Verification widget failed to load. Please refresh or check domain settings."
          );
        },
      });
    };

    if (window.turnstile) {
      renderWidget();
      return () => {
        cancelled = true;
        if (widgetId) window.turnstile?.remove(widgetId);
      };
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-turnstile="true"]'
    );
    if (existingScript) {
      existingScript.addEventListener("load", renderWidget, { once: true });
      return () => {
        cancelled = true;
        if (widgetId) window.turnstile?.remove(widgetId);
      };
    }

    const script = document.createElement("script");
    script.src =
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.dataset.turnstile = "true";
    script.addEventListener("load", renderWidget, { once: true });
    document.head.appendChild(script);

    return () => {
      cancelled = true;
      if (widgetId) window.turnstile?.remove(widgetId);
    };
  }, []);

  const potentialDuplicates = useMemo(
    () => findPotentialDuplicates(company, existingDrives),
    [company, existingDrives]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const parsed = CreateDriveSchema.safeParse({
      company,
      title,
      date,
      deadline,
      category,
      status,
      ctc,
      eligibility: eligibility || "2027 Batch",
      link,
      notes,
      turnstileToken: turnstileToken || (TURNSTILE_SITE_KEY ? "" : "dev-bypass"),
    });

    if (!parsed.success) {
      setFormError(
        parsed.error.issues[0]?.message ?? "Please check your inputs."
      );
      return;
    }

    try {
      const created = await createMutation.mutateAsync(parsed.data);
      onCreated(created);
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to publish drive."
      );
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-drive-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-sm border border-hairline bg-canvas dark:border-hairline-dark dark:bg-surface-dark"
      >
        <div className="flex items-center justify-between border-b border-hairline px-5 py-4 dark:border-hairline-dark">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-widest text-faint dark:text-faint-dark">
              Instant Submission · Zero Login
            </p>
            <h2
              id="add-drive-title"
              className="mt-0.5 font-serif text-xl tracking-tight text-ink dark:text-ink-dark"
            >
              Add 2027 Placement Drive
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-sm p-1.5 text-muted transition-colors hover:bg-subtle hover:text-ink dark:text-muted-dark dark:hover:bg-subtle-dark dark:hover:text-ink-dark"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {formError && (
            <div className="rounded-sm border border-accent/40 bg-accent/10 px-3 py-2 text-xs text-accent dark:border-accent-dark/40 dark:text-accent-dark">
              {formError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-medium uppercase tracking-wider text-muted dark:text-muted-dark">
                Company Name *
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g. TCS, Google, Deloitte"
                className="w-full rounded-sm border border-hairline bg-surface px-3 py-2 text-sm text-ink outline-none transition-colors focus:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:focus:border-ink-dark"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] font-medium uppercase tracking-wider text-muted dark:text-muted-dark">
                Drive / Exam Date (2027) *
              </label>
              <input
                type="date"
                required
                min="2027-01-01"
                max="2027-12-31"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-sm border border-hairline bg-surface px-3 py-2 font-mono text-sm text-ink outline-none transition-colors focus:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:focus:border-ink-dark"
              />
            </div>
          </div>

          {potentialDuplicates.length > 0 && (
            <div className="rounded-sm border border-accent/40 bg-accent/10 p-3 text-xs text-ink dark:border-accent-dark/40 dark:bg-accent-dark/15 dark:text-ink-dark">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-accent dark:text-accent-dark" />
                <div className="space-y-1">
                  <p className="font-medium">
                    Similar company already listed ({potentialDuplicates.length}):
                  </p>
                  <ul className="space-y-1">
                    {potentialDuplicates.slice(0, 3).map((dup) => (
                      <li key={dup.id} className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-muted dark:text-muted-dark">
                          {dup.date}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenExisting(dup);
                          }}
                          className="underline decoration-accent/60 underline-offset-2 hover:text-accent dark:hover:text-accent-dark"
                        >
                          {dup.company} — {dup.title}
                        </button>
                      </li>
                    ))}
                  </ul>
                  <p className="text-[11px] text-muted dark:text-muted-dark">
                    You can still publish if this is a distinct role or drive.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block font-mono text-[11px] font-medium uppercase tracking-wider text-muted dark:text-muted-dark">
              Drive / Role Title *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Software Engineer — University Graduate 2027"
              className="w-full rounded-sm border border-hairline bg-surface px-3 py-2 text-sm text-ink outline-none transition-colors focus:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:focus:border-ink-dark"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-medium uppercase tracking-wider text-muted dark:text-muted-dark">
                Apply-By Deadline
              </label>
              <input
                type="date"
                min="2026-12-01"
                max="2027-12-31"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full rounded-sm border border-hairline bg-surface px-3 py-2 font-mono text-sm text-ink outline-none transition-colors focus:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:focus:border-ink-dark"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] font-medium uppercase tracking-wider text-muted dark:text-muted-dark">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DriveCategory)}
                className="w-full rounded-sm border border-hairline bg-surface px-3 py-2 text-sm text-ink outline-none transition-colors focus:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:focus:border-ink-dark"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] font-medium uppercase tracking-wider text-muted dark:text-muted-dark">
                Date Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as DriveStatus)}
                className="w-full rounded-sm border border-hairline bg-surface px-3 py-2 text-sm text-ink outline-none transition-colors focus:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:focus:border-ink-dark"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-medium uppercase tracking-wider text-muted dark:text-muted-dark">
                Package (CTC)
              </label>
              <input
                type="text"
                maxLength={40}
                value={ctc}
                onChange={(e) => setCtc(e.target.value)}
                placeholder="e.g. 6.5 – 9.0 LPA"
                className="w-full rounded-sm border border-hairline bg-surface px-3 py-2 font-mono text-sm text-ink outline-none transition-colors focus:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:focus:border-ink-dark"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] font-medium uppercase tracking-wider text-muted dark:text-muted-dark">
                Eligibility
              </label>
              <input
                type="text"
                maxLength={120}
                value={eligibility}
                onChange={(e) => setEligibility(e.target.value)}
                placeholder="e.g. B.Tech/BE 2027 · 60% throughout"
                className="w-full rounded-sm border border-hairline bg-surface px-3 py-2 text-sm text-ink outline-none transition-colors focus:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:focus:border-ink-dark"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] font-medium uppercase tracking-wider text-muted dark:text-muted-dark">
              Official URL
            </label>
            <input
              type="url"
              maxLength={400}
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://careers.company.com/..."
              className="w-full rounded-sm border border-hairline bg-surface px-3 py-2 font-mono text-sm text-ink outline-none transition-colors focus:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:focus:border-ink-dark"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted dark:text-muted-dark">
                Exam Pattern / Notes
              </label>
              <span className="font-mono text-[11px] text-faint tabular-nums dark:text-faint-dark">
                {notes.length}/300
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Rounds, coding platform, syllabus, or verification source..."
              className="w-full resize-none rounded-sm border border-hairline bg-surface px-3 py-2 text-sm text-ink outline-none transition-colors focus:border-ink dark:border-hairline-dark dark:bg-canvas-dark dark:text-ink-dark dark:focus:border-ink-dark"
            />
          </div>

          {TURNSTILE_SITE_KEY && <div ref={turnstileRef} className="min-h-[65px]" />}

          <div className="flex items-center justify-end gap-2 border-t border-hairline pt-4 dark:border-hairline-dark">
            <button
              type="button"
              onClick={onClose}
              className="rounded-sm border border-hairline px-4 py-2 text-xs font-medium text-muted transition-colors hover:border-ink hover:text-ink dark:border-hairline-dark dark:text-muted-dark dark:hover:border-ink-dark dark:hover:text-ink-dark"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-sm bg-ink px-4 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent disabled:opacity-50 dark:bg-ink-dark dark:text-ink dark:hover:bg-accent-dark dark:hover:text-ink-dark"
            >
              {createMutation.isPending ? "Publishing..." : "Publish Drive"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
