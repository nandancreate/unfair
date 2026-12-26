import { useCallback, useSyncExternalStore } from "react";
import { DEFAULT_PREFS, type UserPreferences } from "@pc2027/shared";

const PREFS_STORAGE_KEY = "unfair2027_prefs";
const THEME_STORAGE_KEY = "unfair2027_theme";

const prefsListeners = new Set<() => void>();
let cachedPrefsRaw: string | null | undefined;
let cachedPrefsValue: UserPreferences = DEFAULT_PREFS;

function subscribePrefs(cb: () => void) {
  prefsListeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === PREFS_STORAGE_KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    prefsListeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function getPrefsSnapshot(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw === cachedPrefsRaw) return cachedPrefsValue;
    cachedPrefsRaw = raw;
    if (!raw) {
      cachedPrefsValue = DEFAULT_PREFS;
      return cachedPrefsValue;
    }
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    cachedPrefsValue = {
      savedIds: Array.isArray(parsed.savedIds) ? parsed.savedIds : [],
      verifiedIds: Array.isArray(parsed.verifiedIds) ? parsed.verifiedIds : [],
      flaggedIds: Array.isArray(parsed.flaggedIds) ? parsed.flaggedIds : [],
    };
    return cachedPrefsValue;
  } catch {
    return DEFAULT_PREFS;
  }
}

export function writePrefs(next: UserPreferences): void {
  const serialized = JSON.stringify(next);
  cachedPrefsRaw = serialized;
  cachedPrefsValue = next;
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota errors
  }
  prefsListeners.forEach((cb) => cb());
}

export function useUserPreferences() {
  const prefs = useSyncExternalStore(
    subscribePrefs,
    getPrefsSnapshot,
    () => DEFAULT_PREFS
  );

  const toggleSaved = useCallback((id: string): boolean => {
    const current = getPrefsSnapshot();
    const exists = current.savedIds.includes(id);
    const savedIds = exists
      ? current.savedIds.filter((item) => item !== id)
      : [...current.savedIds, id];
    writePrefs({ ...current, savedIds });
    return !exists;
  }, []);

  const setPrefFlag = useCallback(
    (key: "verifiedIds" | "flaggedIds", id: string, active: boolean) => {
      const current = getPrefsSnapshot();
      const exists = current[key].includes(id);
      if (active === exists) return;
      const updated = active
        ? [...current[key], id]
        : current[key].filter((item) => item !== id);
      writePrefs({ ...current, [key]: updated });
    },
    []
  );

  return { prefs, toggleSaved, setPrefFlag };
}

const themeListeners = new Set<() => void>();
function subscribeTheme(cb: () => void) {
  themeListeners.add(cb);
  return () => {
    themeListeners.delete(cb);
  };
}

function getThemeSnapshot(): boolean {
  return document.documentElement.classList.contains("dark");
}

export function useDarkTheme() {
  const isDark = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    () => false
  );

  const toggleTheme = useCallback(() => {
    const nextDark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", nextDark);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextDark ? "dark" : "light");
    } catch {
      // Ignore storage error
    }
    themeListeners.forEach((cb) => cb());
  }, []);

  return { isDark, toggleTheme };
}
