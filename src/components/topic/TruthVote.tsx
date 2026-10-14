"use client";

import Link from "next/link";
import { useEffect, useId, useState, type CSSProperties, type FormEvent } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { timeAgo } from "@/data/topics/list";
import type { TopicTruth, TruthStatus } from "@/data/topics/types";
import { countryName } from "@/data/countries";
import { getSupabase } from "@/lib/supabase/client";

type Disagreement = { user_id: string; name: string; role: string | null; country: string | null; reason: string; created_at: string };

const btn = (on: boolean): CSSProperties => ({
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  font: "inherit",
  fontSize: 15,
  fontWeight: 700,
  color: on ? "var(--inv-bg)" : "var(--inv-fg)",
  background: on ? "var(--inv-fg)" : "transparent",
  border: "1px solid var(--inv-fg)",
  borderRadius: 999,
  padding: "9px 16px",
  cursor: "pointer",
});
const quiet: CSSProperties = { font: "inherit", fontSize: 14, color: "var(--inv-muted)", background: "none", border: 0, padding: 0, cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3 };

/**
 * "Do you agree with this hard truth?" One voice per person: it takes the
 * place of what their answer says. Disagreeing asks for a reason, which is
 * shown to everyone (and makes spam votes cost effort).
 */
export function TruthVote({ slug, onChange }: { slug: string; onChange: (t: TopicTruth) => void }) {
  const { user, openSignin } = usePrefs();
  const [mine, setMine] = useState<{ agree: boolean; reason: string | null } | null | undefined>(undefined);
  const [writing, setWriting] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [why, setWhy] = useState<Disagreement[] | null>(null);
  const [showWhy, setShowWhy] = useState(false);
  const id = useId();

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase || !user) return;
    let live = true;
    supabase
      .from("truth_votes")
      .select("agree, reason")
      .eq("topic_slug", slug)
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (live) setMine((data as { agree: boolean; reason: string | null } | null) ?? null);
      });
    return () => {
      live = false;
    };
  }, [slug, user]);

  // From the feed's ▼: open the "why not?" box straight away.
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("disagree")) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the URL once after mount
    setWriting(true);
    setTimeout(() => document.getElementById(`${id}-why`)?.focus({ preventScroll: true }), 50);
  }, [id]);

  const refresh = async () => {
    const supabase = getSupabase()!;
    const { data } = await supabase.rpc("topic_truth", { p_slug: slug });
    const r = (data as { people: number; backing: number; disagree: number; truth_status: TruthStatus; truth_status_since: string }[] | null)?.[0];
    if (r) onChange({ people: r.people, backing: r.backing, disagree: r.disagree, status: r.truth_status, since: r.truth_status_since });
    if (showWhy) await loadWhy();
  };
  const loadWhy = async () => {
    const { data } = await getSupabase()!.rpc("truth_disagreements", { p_slug: slug });
    setWhy((data ?? []) as Disagreement[]);
  };

  const save = async (agree: boolean, why: string | null) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!user) {
      openSignin({ title: "Sign in to have your say", cta: "Sign in", intro: "One person, one voice: signing in keeps the count honest." });
      return;
    }
    setBusy(true);
    setMsg("");
    const row = { topic_slug: slug, user_id: user.id, agree, reason: agree ? null : why, updated_at: new Date().toISOString() };
    const { error } = mine ? await supabase.from("truth_votes").update(row).eq("topic_slug", slug).eq("user_id", user.id) : await supabase.from("truth_votes").insert(row);
    setBusy(false);
    if (error) {
      setMsg(error.code === "42501" ? "New accounts can vote after their first hour, and up to 50 times a day." : "Couldn't save your vote. Please try again.");
      return;
    }
    setMine({ agree, reason: row.reason });
    setWriting(false);
    await refresh();
  };
  const takeBack = async () => {
    if (!user) return;
    setBusy(true);
    await getSupabase()!.from("truth_votes").delete().eq("topic_slug", slug).eq("user_id", user.id);
    setBusy(false);
    setMine(null);
    await refresh();
  };
  const submitReason = (e: FormEvent) => {
    e.preventDefault();
    const r = reason.trim();
    if (r.length < 10) return setMsg("Please say why in a sentence (at least 10 characters).");
    void save(false, r.slice(0, 500));
  };

  return (
    <div style={{ marginTop: 18, paddingTop: 16, borderTop: "1px solid rgb(var(--inv-fg-rgb) / .18)" }}>
      <p style={{ margin: "0 0 10px", fontSize: 15, fontWeight: 700 }}>Do you agree with this hard truth?</p>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
        <button type="button" aria-pressed={mine?.agree === true} disabled={busy} onClick={() => (mine?.agree === true ? takeBack() : save(true, null))} style={btn(mine?.agree === true)}>
          ✓ I agree
        </button>
        <button
          type="button"
          aria-pressed={mine?.agree === false}
          aria-expanded={writing}
          aria-controls={id}
          disabled={busy}
          onClick={() => {
            if (!user) return void save(false, null);
            if (mine?.agree === false) return void takeBack();
            setWriting((w) => !w);
          }}
          style={btn(mine?.agree === false)}
        >
          ✕ I disagree
        </button>
        {mine && (
          <span style={{ fontSize: 14, color: "var(--inv-muted)" }}>
            {mine.agree ? "You agree." : "You disagree."} Press again to take it back.
          </span>
        )}
      </div>
      {writing && (
        <form id={id} onSubmit={submitReason} style={{ marginTop: 12 }}>
          <label htmlFor={`${id}-why`} style={{ display: "block", fontSize: 14, marginBottom: 6, color: "var(--inv-muted)" }}>
            Why not? Everyone can read your reason.
          </label>
          <textarea
            id={`${id}-why`}
            rows={2}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            style={{ width: "100%", font: "inherit", fontSize: 16, color: "var(--field-fg)", background: "var(--field-bg)", border: "1px solid rgb(var(--inv-fg-rgb) / .3)", borderRadius: 12, padding: "10px 12px" }}
          />
          <button type="submit" disabled={busy} style={{ ...btn(true), marginTop: 8 }}>
            {busy ? "Saving…" : "Send"}
          </button>
        </form>
      )}
      {msg && (
        <p role="alert" style={{ margin: "8px 0 0", fontSize: 14, color: "var(--inv-accent)" }}>
          {msg}
        </p>
      )}
      <p style={{ margin: "10px 0 0", fontSize: 13, color: "var(--inv-muted)" }}>
        One voice per person: your vote replaces what your answer says. <Link href="/about#rules" style={{ color: "inherit" }}>How a hard truth is decided</Link>
      </p>
      <button
        type="button"
        aria-expanded={showWhy}
        onClick={() => {
          setShowWhy((v) => !v);
          if (!why) void loadWhy();
        }}
        style={{ ...quiet, marginTop: 8 }}
      >
        Why people disagree
      </button>
      {showWhy && (
        <ul style={{ listStyle: "none", margin: "10px 0 0", padding: 0, display: "grid", gap: 10 }}>
          {why === null ? (
            <li style={{ fontSize: 14, color: "var(--inv-muted)" }}>Loading…</li>
          ) : why.length === 0 ? (
            <li style={{ fontSize: 14, color: "var(--inv-muted)" }}>No one has disagreed yet.</li>
          ) : (
            why.map((d) => (
              <li key={d.user_id} style={{ fontSize: 15 }}>
                <span style={{ fontWeight: 700 }}>{d.name}</span>
                <span style={{ color: "var(--inv-muted)" }} suppressHydrationWarning>
                  {[d.role, countryName(d.country), timeAgo(d.created_at)].filter(Boolean).map((x) => ` · ${x}`)}
                </span>
                <span style={{ display: "block" }}>{`“${d.reason}”`}</span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
