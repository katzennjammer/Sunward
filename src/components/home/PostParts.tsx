"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { PersonLink } from "@/components/PersonLink";
import { Avatar } from "@/components/explore/panels";
import { countryName } from "@/data/countries";
import { topicHref } from "@/data/content";
import type { TopicListItem } from "@/data/topics/list";
import { getSupabase } from "@/lib/supabase/client";

const fmt = (n: number) => n.toLocaleString("en-US");

/* ------------------------------------------------ my votes (one load, shared) */
type Votes = { user: string | null; map: ReadonlyMap<string, boolean> };
let votes: Votes = { user: null, map: new Map() };
let loadingFor: string | null = null;
const listeners = new Set<() => void>();
const emit = (v: Votes) => {
  votes = v;
  listeners.forEach((l) => l());
};
const EMPTY: Votes = { user: null, map: new Map() };

/** The signed-in person's "I agree" / "I disagree" on every hard truth, loaded once for the whole feed. */
function useMyVotes() {
  const { user } = usePrefs();
  const v = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => votes,
    () => EMPTY,
  );
  useEffect(() => {
    const supabase = getSupabase();
    if (!user || !supabase || votes.user === user.id || loadingFor === user.id) return;
    loadingFor = user.id;
    supabase
      .from("truth_votes")
      .select("topic_slug, agree")
      .eq("user_id", user.id)
      .then(({ data }) => {
        loadingFor = null;
        emit({ user: user.id, map: new Map(((data ?? []) as { topic_slug: string; agree: boolean }[]).map((r) => [r.topic_slug, r.agree])) });
      });
  }, [user]);
  const mine = user && v.user === user.id ? v.map : EMPTY.map;
  const set = (slug: string, agree: boolean | null) => {
    const next = new Map(votes.map);
    if (agree === null) next.delete(slug);
    else next.set(slug, agree);
    emit({ user: votes.user, map: next });
  };
  return { mine, set };
}

const arrow = (on: boolean, up: boolean): CSSProperties => ({
  display: "grid",
  placeItems: "center",
  width: 34,
  height: 30,
  padding: 0,
  border: 0,
  borderRadius: 8,
  cursor: "pointer",
  color: on ? (up ? "var(--accent-text)" : "#5b7cc4") : "var(--fg3)",
  background: on ? (up ? "rgb(255 122 77 / .14)" : "rgb(91 124 196 / .14)") : "transparent",
});

function Arrow({ up }: { up: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" style={{ transform: up ? undefined : "rotate(180deg)" }}>
      <path d="M12 4 4 13h5v7h6v-7h5Z" />
    </svg>
  );
}

/**
 * Reddit-style vote on the hard truth: ▲ is "I agree" (one click, press again
 * to take it back); ▼ is "I disagree", which needs a reason, so it opens the
 * topic at the hard truth. The number is how many people back it.
 */
export function FeedVote({ t, row = false }: { t: TopicListItem; row?: boolean }) {
  const { user, openSignin } = usePrefs();
  const router = useRouter();
  const { mine, set } = useMyVotes();
  const [counts, setCounts] = useState({ backing: t.backing, people: t.people });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const vote = mine.get(t.slug);

  const refresh = async () => {
    const { data } = await getSupabase()!.rpc("topic_truth", { p_slug: t.slug });
    const r = (data as { people: number; backing: number }[] | null)?.[0];
    if (r) setCounts({ backing: r.backing, people: r.people });
  };

  const agree = async () => {
    const supabase = getSupabase();
    if (!supabase || busy) return;
    if (!user) {
      openSignin({ title: "Sign in to have your say", cta: "Sign in", intro: "One person, one voice: signing in keeps the count honest." });
      return;
    }
    setBusy(true);
    setMsg("");
    const { error } =
      vote === true
        ? await supabase.from("truth_votes").delete().eq("topic_slug", t.slug).eq("user_id", user.id)
        : vote === false
          ? await supabase.from("truth_votes").update({ agree: true, reason: null, updated_at: new Date().toISOString() }).eq("topic_slug", t.slug).eq("user_id", user.id)
          : await supabase.from("truth_votes").insert({ topic_slug: t.slug, user_id: user.id, agree: true, reason: null });
    setBusy(false);
    if (error) {
      setMsg(error.code === "42501" ? "New accounts can vote after their first hour (50 votes a day)." : "Couldn't save. Try again.");
      return;
    }
    set(t.slug, vote === true ? null : true);
    await refresh();
  };
  const disagree = async () => {
    const supabase = getSupabase();
    if (user && vote === false && supabase) {
      setBusy(true);
      await supabase.from("truth_votes").delete().eq("topic_slug", t.slug).eq("user_id", user.id);
      setBusy(false);
      set(t.slug, null);
      await refresh();
      return;
    }
    // Disagreeing asks for a reason: that form is on the topic page.
    router.push(`${topicHref(t.slug)}?disagree=1#hard-truth`);
  };

  const pct = counts.people ? Math.round((counts.backing / counts.people) * 100) : 0;
  return (
    <div className={row ? "sw-vote sw-vote-row" : "sw-vote"} role="group" aria-label="Your vote on this hard truth">
      <button type="button" aria-pressed={vote === true} aria-label={vote === true ? "You agree with this hard truth. Take it back" : "I agree with this hard truth"} title="I agree" disabled={busy} onClick={agree} style={arrow(vote === true, true)}>
        <Arrow up />
      </button>
      <span title={counts.people ? `${fmt(counts.backing)} of ${fmt(counts.people)} people back it (${pct}%)` : "No one has weighed in yet"} style={{ fontSize: 14, fontWeight: 700, lineHeight: 1, color: vote === true ? "var(--accent-text)" : vote === false ? "#5b7cc4" : "var(--fg)", minWidth: 18, textAlign: "center" }}>
        {fmt(counts.backing)}
        <span className="sr-only"> people back this hard truth</span>
      </span>
      <button type="button" aria-pressed={vote === false} aria-label={vote === false ? "You disagree. Take it back" : "I disagree (you'll be asked why)"} title="I disagree" disabled={busy} onClick={disagree} style={arrow(vote === false, false)}>
        <Arrow up={false} />
      </button>
      {msg && (
        <span role="alert" className="sw-vote-msg">
          {msg}
        </span>
      )}
    </div>
  );
}

/**
 * The sides as a Reddit-style poll: each side's share of the answers as a
 * bar, with the number written out. The top three by answers, or the first
 * three before anyone answers.
 */
export function SidePoll({ t }: { t: TopicListItem }) {
  const total = t.perSide.reduce((a, b) => a + b, 0);
  const order = t.sideNames.map((name, i) => ({ name, n: t.perSide[i] ?? 0, i }));
  if (total) order.sort((a, b) => b.n - a.n || a.i - b.i);
  const top = order.slice(0, 3);
  const rest = t.sideNames.length - top.length;
  return (
    <div className="sw-poll" aria-label={`${t.groups} sides${total ? `, ${fmt(total)} answers` : ""}`} role="group">
      {top.map((s) => {
        const share = total ? Math.round((s.n / total) * 100) : 0;
        return (
          <div key={s.name} className="sw-poll-row" title={total ? `${s.name}: ${fmt(s.n)} of ${fmt(total)} answers (${share}%)` : s.name}>
            <span className="sw-poll-fill" aria-hidden="true" style={{ width: `${share}%` }} />
            <span className="sw-poll-name">{s.name}</span>
            <span className="sw-poll-num">{total ? `${share}%` : ""}</span>
          </div>
        );
      })}
      <p className="sw-poll-foot">
        {total ? `${fmt(total)} ${total === 1 ? "answer" : "answers"}` : "No answers yet"}
        {rest > 0 ? ` · ${rest} more ${rest === 1 ? "side" : "sides"}` : ""}
      </p>
    </div>
  );
}

/** Share a topic: the phone's share sheet, or copy the link. */
export function PostShare({ t, style }: { t: TopicListItem; style: CSSProperties }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        const url = `${window.location.origin}${topicHref(t.slug)}`;
        try {
          if (typeof navigator.share === "function") await navigator.share({ title: t.title, url });
          else {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          }
        } catch {}
      }}
      style={style}
      className="sw-post-action"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13" />
      </svg>
      {copied ? "Link copied" : "Share"}
    </button>
  );
}

/** "Top answer" under a post, like Reddit's top comment: who said it (with a profile card on hover), and what. */
export function TopAnswer({ t }: { t: TopicListItem }) {
  const a = t.top;
  if (!a) return null;
  const sub = [a.role, countryName(a.country)].filter(Boolean).join(" · ");
  return (
    <div className="sw-rpost-top">
      <p style={{ margin: 0, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 8px", fontSize: 13, color: "var(--fg3)" }}>
        <PersonLink person={a} style={{ display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 700, fontSize: 14, color: "var(--fg)" }}>
          <Avatar name={a.name} size={26} />
          {a.name}
        </PersonLink>
        {sub && <span>{sub}</span>}
        <span aria-hidden="true">•</span>
        <span>{a.agrees > 0 ? `Top answer · ${fmt(a.agrees)} agree` : "Top answer"}</span>
      </p>
      <p className="sw-clamp-2" style={{ margin: "4px 0 0 34px", fontSize: 15, lineHeight: 1.45, color: "var(--fg)" }}>
        {`“${a.viewpoint}”`}
      </p>
    </div>
  );
}

/** "Priya, Chen and 34 others answered", with their faces (each opens a profile card). */
export function Voices({ t }: { t: TopicListItem }) {
  const v = t.voices ?? [];
  if (!v.length) return null;
  const named = v.slice(0, 2).map((p) => p.name);
  const others = t.answers - named.length;
  return (
    <p style={{ margin: "10px 0 0", display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--fg3)" }}>
      <span className="sw-avatar-stack">
        {v.map((p) => (
          <PersonLink key={p.id} person={p} style={{ display: "block", borderRadius: "50%" }}>
            <Avatar name={p.name} size={24} />
            <span className="sr-only">{p.name}</span>
          </PersonLink>
        ))}
      </span>
      <span>
        {others > 0 ? `${named.join(", ")} and ${fmt(others)} ${others === 1 ? "other" : "others"} answered` : `${named.join(" and ")} answered`}
      </span>
    </p>
  );
}
