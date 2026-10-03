"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Same-tab change signal (the browser's "storage" event only fires in other tabs). */
const EVENT = "sunward-storage";

/**
 * A string kept in localStorage for this visitor (a per-device convenience,
 * e.g. "where do you stand" answers or today's game). Renders null on the
 * server and until the browser value is read, so there is no hydration
 * mismatch. Reads and writes are wrapped in try/catch because storage can be
 * blocked (private windows, strict settings).
 */
export function useStored(key: string): [string | null, (value: string | null) => void] {
  const value = useSyncExternalStore(
    (cb) => {
      window.addEventListener("storage", cb);
      window.addEventListener(EVENT, cb);
      return () => {
        window.removeEventListener("storage", cb);
        window.removeEventListener(EVENT, cb);
      };
    },
    () => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const set = useCallback(
    (v: string | null) => {
      try {
        if (v === null) localStorage.removeItem(key);
        else localStorage.setItem(key, v);
      } catch {}
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );
  return [value, set];
}
