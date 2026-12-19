"use client";

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import {
  DEFAULT_MATERIAL,
  DEFAULT_THEME,
  MATERIALS,
  THEMES,
  getTheme,
  resolveMaterial,
  resolveTheme,
  STORAGE_KEYS,
  type MaterialId,
  type Mood,
  type SoftTouchPreferences,
  type ThemeId,
} from "./materials";
import { currentAccount, loadAccountLook, saveAccountLook } from "./accountLook";
import { swapMaterialSheet } from "./materialSheet";
import { installTextures } from "./textures";

interface SoftTouchContextValue extends SoftTouchPreferences {
  mood: Mood;
  setMaterial: (material: MaterialId) => void;
  setTheme: (theme: ThemeId) => void;
  preview: (search: string) => void;
}

const SoftTouchContext = createContext<SoftTouchContextValue | null>(null);

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Preferences remain usable when browser storage is unavailable.
  }
}

function readPreferences(): SoftTouchPreferences {
  const theme = read(STORAGE_KEYS.theme);
  const light = theme === null &&
    Boolean(window.matchMedia?.("(prefers-color-scheme: light)").matches);

  return {
    material: resolveMaterial(read(STORAGE_KEYS.material)),
    theme: resolveTheme(theme, light),
  };
}

export function resolveDesignPreferences(
  search: string,
  fallback: SoftTouchPreferences,
): SoftTouchPreferences {
  const query = new URLSearchParams(search);

  return {
    material: MATERIALS.find(
      ({ id }) => id === query.get("material"),
    )?.id ?? fallback.material,
    theme: THEMES.find(
      ({ id }) => id === query.get("theme"),
    )?.id ?? fallback.theme,
  };
}

function applyTheme(theme: ThemeId): void {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.mood = getTheme(theme).mood;
}

function isGallery(): boolean {
  return window.location.pathname.replace(/\/+$/, "") === "/design";
}

export function SoftTouchProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname?.();
  const [preferences, setPreferences] = useState<SoftTouchPreferences>({
    material: DEFAULT_MATERIAL,
    theme: DEFAULT_THEME,
  });

  const [initialized, setInitialized] = useState(false);
  const saved = useRef<SoftTouchPreferences | null>(null);
  // The sign-in whose saved look was last fetched (see the account sync below).
  const syncedAccount = useRef<string | null>(null);
  // What the person picked while that fetch was on its way: newer than the reply.
  const picked = useRef({ material: false, theme: false });

  const preview = useCallback((search: string) => {
    if (!isGallery()) return;
    setPreferences(
      resolveDesignPreferences(search, saved.current ?? readPreferences()),
    );
  }, []);

  useLayoutEffect(() => {
    const initial = saved.current ?? readPreferences();
    saved.current = initial;

    const next = isGallery()
      ? resolveDesignPreferences(window.location.search, initial)
      : initial;

    applyTheme(next.theme);
    setPreferences(next);
    setInitialized(true);
  }, [pathname]);

  useLayoutEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: light)");

    function syncSystem() {
      if (read(STORAGE_KEYS.theme) !== null) return;

      const next = {
        ...(saved.current ?? readPreferences()),
        theme: resolveTheme(null, Boolean(media?.matches)),
      };

      saved.current = next;
      if (!isGallery()) {
        setPreferences((current) => ({ ...current, theme: next.theme }));
      }
    }

    function syncStorage(event: StorageEvent) {
      if (
        event.key !== null &&
        event.key !== STORAGE_KEYS.material &&
        event.key !== STORAGE_KEYS.theme
      ) return;

      const next = readPreferences();
      saved.current = next;

      if (!isGallery()) setPreferences(next);
    }

    window.addEventListener("storage", syncStorage);
    media?.addEventListener?.("change", syncSystem);

    return () => {
      window.removeEventListener("storage", syncStorage);
      media?.removeEventListener?.("change", syncSystem);
    };
  }, []);

  useLayoutEffect(() => installTextures(), []);

  // The look saved on the account follows the person to every device. Checked
  // after each navigation, so signing in (which navigates) picks it up. The
  // account wins; a half it has never saved is filled from this device's own
  // choice, so the first sync keeps the look the person already picked.
  useLayoutEffect(() => {
    const signedIn = currentAccount();
    if (signedIn === syncedAccount.current) return;
    syncedAccount.current = signedIn;
    if (!signedIn) return;

    picked.current = { material: false, theme: false };
    void loadAccountLook().then((account) => {
      // Not cancelled by changing page (signing in redirects straight away),
      // only by signing out or into another account meanwhile.
      if (!account || currentAccount() !== signedIn) return;
      const local = {
        material: read(STORAGE_KEYS.material),
        theme: read(STORAGE_KEYS.theme),
      };
      const next = { ...(saved.current ?? readPreferences()) };
      const upload: { material?: MaterialId; theme?: ThemeId } = {};

      if (picked.current.material) {
        // Already shown, and already saved to the account.
      } else if (account.material) {
        next.material = account.material;
        write(STORAGE_KEYS.material, account.material);
      } else if (local.material !== null) {
        upload.material = resolveMaterial(local.material);
      }
      if (picked.current.theme) {
        // Already shown, and already saved to the account.
      } else if (account.theme) {
        next.theme = account.theme;
        write(STORAGE_KEYS.theme, account.theme);
      } else if (local.theme !== null) {
        upload.theme = resolveTheme(local.theme);
      }

      if (Object.keys(upload).length > 0) void saveAccountLook(upload);
      saved.current = next;
      if (!isGallery()) setPreferences(next);
    });
  }, [pathname]);

  useLayoutEffect(() => {
    if (initialized) applyTheme(preferences.theme);
  }, [initialized, preferences.theme]);

  const material = preferences.material;

  useLayoutEffect(() => {
    if (!initialized) return;

    return swapMaterialSheet(material, undefined, () => {
      // The new material's stylesheet could not load (offline): stay on the
      // one still showing, and save that back so the choice matches the page.
      const active = resolveMaterial(document.documentElement.dataset.material);
      setPreferences((current) => ({ ...current, material: active }));
      if (!isGallery()) {
        write(STORAGE_KEYS.material, active);
        saved.current = { ...(saved.current ?? readPreferences()), material: active };
        void saveAccountLook({ material: active });
      }
    });
  }, [initialized, material]);

  const setMaterial = useCallback((value: MaterialId) => {
    const next = resolveMaterial(value);

    // Saved at once (the page shows it as soon as its stylesheet arrives).
    if (!isGallery()) {
      picked.current.material = true;
      write(STORAGE_KEYS.material, next);
      saved.current = { ...(saved.current ?? readPreferences()), material: next };
      void saveAccountLook({ material: next });
    }

    setPreferences((current) => {
      if (current.material === next) return current;
      return { ...current, material: next };
    });
  }, []);

  const setTheme = useCallback((value: ThemeId) => {
    const theme = resolveTheme(value);

    if (!isGallery()) {
      picked.current.theme = true;
      write(STORAGE_KEYS.theme, theme);
      saved.current = {
        ...(saved.current ?? readPreferences()),
        theme,
      };
      void saveAccountLook({ theme });
    }

    setPreferences((current) => ({ ...current, theme }));
  }, []);

  const value = useMemo<SoftTouchContextValue>(() => ({
    ...preferences,
    mood: getTheme(preferences.theme).mood,
    setMaterial,
    setTheme,
    preview,
  }), [preferences, setMaterial, setTheme, preview]);

  return createElement(SoftTouchContext.Provider, { value }, children);
}

export function useOptionalSoftTouch(): SoftTouchContextValue | null {
  return useContext(SoftTouchContext);
}

export function useSoftTouch(): SoftTouchContextValue {
  const context = useOptionalSoftTouch();

  if (!context) {
    throw new Error("useSoftTouch requires a SoftTouchProvider.");
  }

  return context;
}
