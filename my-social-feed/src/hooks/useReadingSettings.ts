"use client";

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/hooks/useAuth";
import { API_URL } from "@/lib/config";
import { accountOf, freshToken } from "@/lib/session";

export interface ReadingSettings {
  stopAfter: 15 | 20 | 30 | 0;
  readingView: boolean;
  loaded: boolean;
  setStopAfter(v: 15 | 20 | 30 | 0): void;
  setReadingView(v: boolean): void;
}

type Preferences = Pick<ReadingSettings, "stopAfter" | "readingView">;

type WireSettings = {
  stop_after: Preferences["stopAfter"];
  reading_view: boolean;
};

const DEFAULTS: Preferences = {
  stopAfter: 20,
  readingView: false,
};

const STORAGE_KEY = "radshift.reading-settings.v1";
const ENDPOINT = `${API_URL}/profile/me/reading-settings`;

const ReadingContext = createContext<ReadingSettings>({
  ...DEFAULTS,
  loaded: false,
  setStopAfter: () => undefined,
  setReadingView: () => undefined,
});

function parseSettings(value: unknown): Preferences {
  const data = (value ?? {}) as Partial<WireSettings>;

  return {
    stopAfter:
      data.stop_after === 15 ||
      data.stop_after === 20 ||
      data.stop_after === 30 ||
      data.stop_after === 0
        ? data.stop_after
        : DEFAULTS.stopAfter,
    readingView:
      typeof data.reading_view === "boolean"
        ? data.reading_view
        : DEFAULTS.readingView,
  };
}

function readLocal(): Preferences {
  try {
    return parseSettings(
      JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null"),
    );
  } catch {
    return { ...DEFAULTS };
  }
}

function writeLocal(value: Preferences): void {
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      stop_after: value.stopAfter,
      reading_view: value.readingView,
    }),
  );
}

function identity(token: string | null | undefined): string | null {
  if (!token) return null;

  try {
    return accountOf(token) ?? token;
  } catch {
    return token;
  }
}

export function ReadingSettingsProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { token } = useAuth();
  const account = identity(token);

  const [preferences, setPreferences] = useState<Preferences>(DEFAULTS);
  const [loadedFor, setLoadedFor] = useState<string | null | undefined>(
    undefined,
  );

  const current = useRef<Preferences>(DEFAULTS);
  const confirmed = useRef<Preferences>(DEFAULTS);
  const generation = useRef(0);
  const revisions = useRef({ stopAfter: 0, readingView: 0 });
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    const mine = ++generation.current;
    const controller = new AbortController();

    current.current = { ...DEFAULTS };
    confirmed.current = { ...DEFAULTS };
    revisions.current = { stopAfter: 0, readingView: 0 };
    queue.current = Promise.resolve();

    setPreferences({ ...DEFAULTS });
    setLoadedFor(undefined);

    function finish(value: Preferences) {
      if (mine !== generation.current) return;

      current.current = value;
      confirmed.current = value;
      setPreferences(value);
      setLoadedFor(account);
    }

    async function load() {
      if (!account) {
        finish(readLocal());
        return;
      }

      try {
        const bearer = await freshToken();

        if (
          mine !== generation.current ||
          !bearer ||
          identity(bearer) !== account
        ) {
          finish({ ...DEFAULTS });
          return;
        }

        const response = await fetch(ENDPOINT, {
          headers: { Authorization: `Bearer ${bearer}` },
          signal: controller.signal,
        });

        finish(
          response.ok
            ? parseSettings(await response.json())
            : { ...DEFAULTS },
        );
      } catch {
        finish({ ...DEFAULTS });
      }
    }

    void load();

    return () => {
      generation.current += 1;
      controller.abort();
    };
  }, [account]);

  const loaded = loadedFor === account;

  const change = useCallback(
    <K extends keyof Preferences>(field: K, value: Preferences[K]) => {
      if (!loaded || current.current[field] === value) return;

      const mine = generation.current;
      const revision = ++revisions.current[field];
      const next = { ...current.current, [field]: value };

      current.current = next;
      setPreferences(next);

      function revert() {
        if (
          mine !== generation.current ||
          revision !== revisions.current[field]
        ) {
          return;
        }

        const restored = {
          ...current.current,
          [field]: confirmed.current[field],
        };

        current.current = restored;
        setPreferences(restored);
      }

      if (!account) {
        try {
          writeLocal(next);
          confirmed.current = next;
        } catch {
          revert();
        }
        return;
      }

      // Serialize writes so quick toggles reach the server in order.
      // A failed older request must never undo a newer selection.
      queue.current = queue.current.then(async () => {
        if (mine !== generation.current) return;

        try {
          const bearer = await freshToken();

          if (
            mine !== generation.current ||
            !bearer ||
            identity(bearer) !== account
          ) {
            revert();
            return;
          }

          const response = await fetch(ENDPOINT, {
            method: "PUT",
            headers: {
              Authorization: `Bearer ${bearer}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(
              field === "stopAfter"
                ? { stop_after: value }
                : { reading_view: value },
            ),
          });

          if (!response.ok) {
            revert();
            return;
          }

          if (mine === generation.current) {
            confirmed.current = {
              ...confirmed.current,
              [field]: value,
            };
          }
        } catch {
          revert();
        }
      });
    },
    [account, loaded],
  );

  const setStopAfter = useCallback(
    (value: ReadingSettings["stopAfter"]) => change("stopAfter", value),
    [change],
  );

  const setReadingView = useCallback(
    (value: boolean) => change("readingView", value),
    [change],
  );

  const value = useMemo<ReadingSettings>(
    () => ({
      ...(loaded ? preferences : DEFAULTS),
      loaded,
      setStopAfter,
      setReadingView,
    }),
    [loaded, preferences, setStopAfter, setReadingView],
  );

  return createElement(ReadingContext.Provider, { value }, children);
}

export function useReadingSettings(): ReadingSettings {
  return useContext(ReadingContext);
}
