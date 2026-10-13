"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import type { Contribution } from "@/lib/data";

/**
 * The signed-in person's own data, read in the browser (row level security
 * keeps each person to their own rows): contribution numbers and search
 * history.
 */

export function useContribution(userId: string | null | undefined): Contribution | null {
  const [data, setData] = useState<{ id: string; c: Contribution } | null>(null);
  useEffect(() => {
    const supabase = getSupabase();
    if (!userId || !supabase) return;
    let live = true;
    supabase.rpc("contribution", { p_user: userId }).then(({ data: rows }) => {
      const c = (rows as Contribution[] | null)?.[0];
      if (live && c) setData({ id: userId, c });
    });
    return () => {
      live = false;
    };
  }, [userId]);
  return data && data.id === userId ? data.c : null;
}

export type SearchEntry = { id: number; query: string; topic_slug: string | null; created_at: string };

export function useSearchHistory(userId: string | null | undefined, limit = 50) {
  const [state, setState] = useState<{ id: string; items: SearchEntry[] } | null>(null);
  useEffect(() => {
    const supabase = getSupabase();
    if (!userId || !supabase) return;
    let live = true;
    supabase
      .from("search_history")
      .select("id, query, topic_slug, created_at")
      .order("created_at", { ascending: false })
      .limit(limit)
      .then(({ data }) => {
        if (live) setState({ id: userId, items: (data ?? []) as SearchEntry[] });
      });
    return () => {
      live = false;
    };
  }, [userId, limit]);

  const items = state && state.id === userId ? state.items : null;

  const remove = useCallback(
    async (id: number) => {
      const supabase = getSupabase();
      if (!supabase || !userId) return;
      setState((s) => (s ? { ...s, items: s.items.filter((i) => i.id !== id) } : s));
      await supabase.from("search_history").delete().eq("id", id);
    },
    [userId],
  );
  const clear = useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase || !userId) return;
    setState((s) => (s ? { ...s, items: [] } : s));
    await supabase.from("search_history").delete().eq("user_id", userId);
  }, [userId]);

  return { items, remove, clear };
}

// The last search saved in this tab, so a page re-render doesn't save it twice.
let lastSaved = "";

/** Saves a search to the signed-in person's history (the same search twice in a row is kept once). */
export async function recordSearch(userId: string, query: string, topicSlug: string | null) {
  const supabase = getSupabase();
  const q = query.trim().slice(0, 200);
  const key = `${userId}\n${q.toLowerCase()}`;
  if (!supabase || !q || lastSaved === key) return;
  lastSaved = key;
  const { data: last } = await supabase.from("search_history").select("query").order("created_at", { ascending: false }).limit(1);
  if ((last as { query: string }[] | null)?.[0]?.query.toLowerCase() === q.toLowerCase()) return;
  await supabase.from("search_history").insert({ query: q, topic_slug: topicSlug });
}

/** Whether the signed-in person is an editor (null while checking). The database enforces it either way. */
export function useIsAdmin(userId: string | null | undefined): boolean | null {
  const [state, setState] = useState<{ id: string; admin: boolean } | null>(null);
  useEffect(() => {
    const supabase = getSupabase();
    if (!userId || !supabase) return;
    let live = true;
    supabase.rpc("is_admin").then(({ data }) => {
      if (live) setState({ id: userId, admin: data === true });
    });
    return () => {
      live = false;
    };
  }, [userId]);
  if (!userId) return false;
  return state && state.id === userId ? state.admin : null;
}
