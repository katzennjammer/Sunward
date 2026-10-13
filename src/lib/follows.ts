"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { getSupabase } from "@/lib/supabase/client";

/**
 * Topics and people the signed-in person follows. Loaded once per sign-in and
 * shared by every Follow button on the page (one store, many buttons).
 * Following needs an account: signed-out visitors get the sign-in dialog, and
 * the follow happens right after they sign in.
 */
type Snapshot = { user: string | null; topics: ReadonlySet<string>; people: ReadonlySet<string>; ready: boolean };

const EMPTY: Snapshot = { user: null, topics: new Set(), people: new Set(), ready: false };
let snap: Snapshot = EMPTY;
const listeners = new Set<() => void>();
const emit = (next: Snapshot) => {
  snap = next;
  listeners.forEach((l) => l());
};
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

let loadingFor: string | null = null;

async function load(user: string) {
  if (loadingFor === user || (snap.user === user && snap.ready)) return;
  loadingFor = user;
  const supabase = getSupabase();
  if (!supabase) return;
  const [t, p] = await Promise.all([
    supabase.from("topic_follows").select("topic_slug"),
    supabase.from("follows").select("followee"),
  ]);
  if (loadingFor !== user) return;
  loadingFor = null;
  emit({
    user,
    topics: new Set(((t.data ?? []) as { topic_slug: string }[]).map((r) => r.topic_slug)),
    people: new Set(((p.data ?? []) as { followee: string }[]).map((r) => r.followee)),
    ready: true,
  });
}

/** Adds or removes one follow, optimistically; puts it back if the database refuses. */
async function setFollow(kind: "topics" | "people", id: string, on: boolean) {
  const supabase = getSupabase();
  if (!supabase) return false;
  const before = snap;
  const next = new Set(snap[kind]);
  if (on) next.add(id);
  else next.delete(id);
  emit({ ...snap, [kind]: next });
  const { error } =
    kind === "topics"
      ? on
        ? await supabase.from("topic_follows").insert({ topic_slug: id })
        : await supabase.from("topic_follows").delete().eq("topic_slug", id)
      : on
        ? await supabase.from("follows").insert({ followee: id })
        : await supabase.from("follows").delete().eq("followee", id);
  // 23505: already following (another tab, or a double click) is fine.
  if (error && error.code !== "23505") {
    emit(before);
    return false;
  }
  return true;
}

export function useFollows() {
  const { user, ready: authReady, openSignin } = usePrefs();
  const s = useSyncExternalStore(subscribe, () => snap, () => EMPTY);

  useEffect(() => {
    if (!user) {
      if (snap.user) emit(EMPTY);
      return;
    }
    void load(user.id);
  }, [user]);

  const mine = user && s.user === user.id ? s : EMPTY;

  // Signed out: sign in first, then follow, then reload the follows for the new account.
  const ask = (title: string, intro: string, kind: "topics" | "people", id: string) =>
    openSignin({
      title,
      intro,
      cta: "Sign in",
      onSignedIn: async (u) => {
        await setFollow(kind, id, true);
        snap = EMPTY;
        loadingFor = null;
        void load(u.id);
      },
    });

  return {
    /** Signed in and the follows have loaded (or signed out and auth is known). */
    ready: user ? mine.ready : authReady,
    topics: mine.topics,
    people: mine.people,
    toggleTopic(slug: string) {
      if (!user) {
        ask("Follow this topic", "Sign in to hear when its hard truth changes.", "topics", slug);
        return;
      }
      void setFollow("topics", slug, !snap.topics.has(slug));
    },
    togglePerson(id: string, name: string) {
      if (!user) {
        ask(`Follow ${name}`, "Sign in to follow people and see their answers on every topic.", "people", id);
        return;
      }
      if (id === user.id) return;
      void setFollow("people", id, !snap.people.has(id));
    },
  };
}
