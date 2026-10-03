"use client";

import { useStored } from "./useStored";

/**
 * A set of ids kept on this device (people you follow, sources you saved).
 * Stand-in until accounts exist; the keys are named so they can be migrated.
 */
export function useSavedSet<T extends string | number>(key: string) {
  const [raw, setRaw] = useStored(key);
  let list: T[] = [];
  try {
    list = raw ? (JSON.parse(raw) as T[]) : [];
  } catch {}
  const has = (id: T) => list.includes(id);
  const toggle = (id: T) => setRaw(JSON.stringify(has(id) ? list.filter((x) => x !== id) : [...list, id]));
  return { list, has, toggle };
}

export const FOLLOWS_KEY = "sunward-following";
export const SAVED_SOURCES_KEY = "sunward-saved-sources";
