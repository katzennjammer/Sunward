"use client";

import { useEffect, useSyncExternalStore } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { SUPABASE_URL } from "@/lib/supabase/config";

/*
 * Profile photos. Each avatar on the page asks for its person's photo; the
 * requests made in the same moment are fetched together in one query, and
 * the answers are kept for the rest of the visit.
 */
const paths = new Map<string, string | null>();
const wanted = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
// Before the photos migration there is no avatar_path column: stop asking.
let off = false;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const emit = () => {
  version++;
  listeners.forEach((l) => l());
};
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

function flush() {
  timer = null;
  const ids = [...wanted].filter((id) => !paths.has(id));
  wanted.clear();
  const supabase = getSupabase();
  if (!ids.length || !supabase || off) return;
  ids.forEach((id) => paths.set(id, null));
  for (let i = 0; i < ids.length; i += 100)
    supabase
      .from("profiles")
      .select("id, avatar_path")
      .in("id", ids.slice(i, i + 100))
      .then(({ data, error }) => {
        if (error) {
          off = true;
          return;
        }
        for (const r of (data ?? []) as { id: string; avatar_path: string | null }[]) paths.set(r.id, r.avatar_path);
        emit();
      });
}

/** The public address of a stored photo (example profiles use drawn faces shipped with the site). */
export const avatarUrl = (path: string) => (path.startsWith("demo/") ? `/assets/avatars/${path}` : `${SUPABASE_URL}/storage/v1/object/public/avatars/${path}`);

/** The photo for a person, or null (no photo, or not loaded yet). */
export function useAvatar(id?: string | null): string | null {
  useSyncExternalStore(subscribe, () => version, () => 0);
  useEffect(() => {
    if (!id || !UUID.test(id) || paths.has(id) || off) return;
    wanted.add(id);
    timer ??= setTimeout(flush, 20);
  }, [id]);
  const p = id ? paths.get(id) : null;
  return p ? avatarUrl(p) : null;
}

/** After changing your photo: show the new one everywhere straight away. */
export function setAvatarPath(id: string, path: string | null) {
  paths.set(id, path);
  emit();
}
