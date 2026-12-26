import { Moon, Plus, Sun } from "lucide-react";

interface HeaderProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenAdd: () => void;
}

export function Header({
  isDark,
  onToggleTheme,
  onOpenAdd,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-canvas dark:border-hairline-dark dark:bg-canvas-dark">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3.5">
          {/* Sheared Eclipse Logo Mark */}
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 64 64"
            fill="none"
            className="h-9 w-9 shrink-0"
            aria-hidden="true"
          >
            <rect
              x="1"
              y="1"
              width="62"
              height="62"
              rx="14"
              className="fill-ink dark:fill-surface-dark"
              stroke={isDark ? "#2A2A27" : "#111110"}
              strokeWidth="2"
            />
            <path
              d="M21.73 38.67A16.5 16.5 0 0 1 45.07 15.33Z"
              className="fill-accent dark:fill-accent-dark"
            />
            <path
              d="M42.27 25.33A16.5 16.5 0 0 1 18.93 48.67Z"
              fill="#F7F6F2"
            />
          </svg>

          <div className="min-w-0">
            <h1 className="flex items-center gap-1.5 text-lg font-bold tracking-[-0.03em] text-ink dark:text-ink-dark">
              <span>UNFAIR</span>
              <span className="rounded bg-accent px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none tracking-normal text-canvas dark:bg-accent-dark">
                27
              </span>
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle dark mode"
            className="inline-flex items-center justify-center rounded-sm border border-hairline bg-surface p-2 text-muted transition-colors hover:border-ink hover:text-ink dark:border-hairline-dark dark:bg-surface-dark dark:text-muted-dark dark:hover:border-ink-dark dark:hover:text-ink-dark"
          >
            {isDark ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenAdd}
            className="inline-flex items-center gap-1.5 rounded-sm bg-ink px-3.5 py-2 text-xs font-medium text-canvas transition-colors hover:bg-accent dark:bg-ink-dark dark:text-ink dark:hover:bg-accent-dark dark:hover:text-ink-dark"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Drive</span>
          </button>
        </div>
      </div>
    </header>
  );
}
