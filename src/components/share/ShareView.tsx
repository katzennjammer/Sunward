"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { CreateTopicDialog } from "@/components/CreateTopic";
import { PageShell } from "@/components/PageShell";
import { usePrefs } from "@/components/PrefsProvider";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { ClaimBadge } from "@/components/explore/claims";
import { ROLES, topicHref } from "@/data/content";
import { CountrySelect } from "@/components/CountrySelect";
import { closestGroup } from "@/data/topics/stats";
import type { TopicGroup } from "@/data/topics/types";
import { getSupabase } from "@/lib/supabase/client";
import { SERIF, eyebrow, tilde } from "@/lib/styles";
import { TopicCombo } from "./TopicCombo";

/* eslint-disable @next/next/no-img-element -- plain <img> keeps the design's exact sizing */

const field: CSSProperties = { display: "flex", flexDirection: "column", gap: 10 };
const label: CSSProperties = { fontSize: 19, fontWeight: 700 };
const help: CSSProperties = { fontSize: 17, color: "var(--fg3)" };
const input = (border: string): CSSProperties => ({
  font: "inherit",
  fontSize: 20,
  color: "var(--field-fg)",
  background: "var(--field-bg)",
  border: `2px solid ${border}`,
  borderRadius: 16,
  padding: "16px 18px",
});
const intro: CSSProperties = { margin: "24px 0 0", maxWidth: 580, fontSize: 21, color: "var(--fg2)" };
const tipNum: CSSProperties = { fontFamily: SERIF, fontSize: 28, lineHeight: 1.1, color: "var(--accent-text)" };
const tipRow: CSSProperties = {
  display: "flex",
  gap: 18,
  padding: "18px 0",
  borderBottom: "1px solid rgb(var(--fg-rgb) / .18)",
};

const DRAFT_KEY = "sunward-share-draft";

/** A topic people can answer, with its sides (for the side picker). */
export type ShareTopic = { slug: string; title: string; groups: Pick<TopicGroup, "name" | "summary" | "keywords" | "claim">[] };

export function ShareView({
  topics,
  initialSlug,
  initialSide,
  openSignin: openOnLoad,
}: {
  topics: ShareTopic[];
  initialSlug?: string;
  initialSide?: number;
  openSignin: boolean;
}) {
  const { user, accounts, openSignin } = usePrefs();
  const [topic, setTopic] = useState(topics.find((t) => t.slug === initialSlug)?.title ?? "");
  const [side, setSide] = useState<number | null>(initialSide ?? null);
  const [asking, setAsking] = useState(false);
  const [view, setView] = useState("");
  const [exp, setExp] = useState("");
  const [src, setSrc] = useState("");
  const [role, setRole] = useState<string | null>(null);
  const [country, setCountry] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  // Keep the draft for this tab, so it survives signing in with Google (which leaves the page).
  useEffect(() => {
    try {
      const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "null");
      if (!d) return;
      /* eslint-disable react-hooks/set-state-in-effect -- restore the draft once after mount */
      // Restore only a draft for the same topic (or any draft when no topic was asked for).
      if (!d.topic || (initialSlug && d.topic !== topics.find((t) => t.slug === initialSlug)?.title)) return;
      setTopic(d.topic);
      if (typeof d.side === "number" && initialSide === undefined) setSide(d.side);
      setView(d.view ?? "");
      setExp(d.exp ?? "");
      setSrc(d.src ?? "");
      setRole(d.role ?? null);
      setCountry(d.country ?? null);
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ topic, side, view, exp, src, role, country }));
    } catch {}
  }, [topic, side, view, exp, src, role, country]);

  const known = topics.find((t) => t.title.toLowerCase() === topic.trim().toLowerCase()) ?? null;
  const slug = known?.slug ?? "";
  // Until they pick one, suggest the side whose words match what they wrote.
  const suggested = known && side === null ? closestGroup(known, `${view} ${exp}`) : -1;
  const chosen = side ?? (suggested >= 0 ? suggested : null);

  // One answer per person per topic: if they already answered this one, load it for editing.
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase || !user || !slug) return;
    let alive = true;
    supabase
      .from("answers")
      .select("viewpoint, explanation, source, role, side")
      .eq("topic_slug", slug)
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!alive) return;
        setEditing(!!data);
        if (user.country) setCountry((c) => c ?? user.country);
        if (data && !view && !exp) {
          setView(data.viewpoint);
          setExp(data.explanation);
          setSrc(data.source ?? "");
          setRole(data.role ?? null);
          if (data.side !== null && side === null) setSide(data.side);
        }
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the topic or person changes, not on every keystroke
  }, [slug, user]);

  /** Saves the answer (one per person per topic: sharing again replaces it). */
  const save = async () => {
    const supabase = getSupabase();
    if (!supabase) {
      // Accounts not connected yet: show the thank-you screen, nothing is stored.
      setDone(true);
      window.scrollTo(0, 0);
      return;
    }
    setSaving(true);
    setSaveError("");
    const row = {
      topic_slug: slug,
      topic_title: (known?.title ?? topic.trim()).slice(0, 160),
      side: chosen,
      viewpoint: view.trim(),
      explanation: exp.trim(),
      source: src.trim() || null,
      role,
      country,
      updated_at: new Date().toISOString(),
    };
    let { error } = await supabase.from("answers").upsert(row, { onConflict: "topic_slug,user_id" });
    // Before the countries migration: save without it.
    if (error && /country/.test(error.message)) {
      const { country: _drop, ...rest } = row;
      void _drop;
      ({ error } = await supabase.from("answers").upsert(rest, { onConflict: "topic_slug,user_id" }));
    }
    // Remember the country on the profile the first time it's given.
    if (!error && country && user && !user.country) await supabase.from("profiles").update({ country }).eq("id", user.id);
    setSaving(false);
    if (error) {
      setSaveError(`Couldn't save your viewpoint: ${error.message}`);
      return;
    }
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {}
    setDone(true);
    window.scrollTo(0, 0);
  };

  // ?signin=1 opens the sign-in dialog (linked from the Topic page header).
  useEffect(() => {
    if (openOnLoad) openSignin();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on first load
  }, []);

  const topicErr = tried && !known ? (topic.trim() ? "That topic doesn't exist yet. Ask it as a question:" : "Please pick a topic.") : "";
  const sideErr = tried && known && chosen === null ? "Please pick the side closest to yours." : "";
  const viewErr = tried && !view.trim() ? "Please write your viewpoint." : "";
  const expErr = tried && exp.trim().length < 20 ? "Please explain a little more (at least 20 letters)." : "";

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!known || chosen === null || !view.trim() || exp.trim().length < 20) return;
    if (user || !accounts) {
      void save();
      return;
    }
    openSignin({
      title: "One last step",
      cta: "Sign in and share",
      intro: (
        <p style={{ margin: "16px 0 0", fontSize: 18, color: "var(--fg2)" }}>
          Your viewpoint is ready. Sign in so readers know a real person shared it. We only show your first name and the
          “I am a…” label, never your email.
        </p>
      ),
      onSignedIn: () => void save(),
    });
  };

  return (
    <PageShell>
      <SiteHeader navBase="/" />

      {asking && <CreateTopicDialog query={topic} onClose={() => setAsking(false)} />}
      {!done ? (
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,460px),1fr))",
            gap: 64,
            padding: "64px 0 110px",
          }}
        >
          <div>
            <p style={{ ...eyebrow, margin: "0 0 18px" }}>Add your side</p>
            <h1
              style={{
                margin: 0,
                fontFamily: SERIF,
                fontWeight: 500,
                fontSize: "clamp(54px,7vw,104px)",
                lineHeight: 0.94,
                letterSpacing: "-.03em",
                color: "var(--fg)",
              }}
            >
              Share a viewpoint <span style={tilde}>~</span>
            </h1>
            <p style={intro}>
              You don&apos;t need a title or a degree. Say what you know, then explain how you know it.
            </p>

            <form
              onSubmit={onSubmit}
              noValidate
              style={{ marginTop: 44, display: "flex", flexDirection: "column", gap: 30 }}
            >
              <div style={field}>
                <label htmlFor="f-topic" style={label}>
                  Topic
                </label>
                <TopicCombo
                  id="f-topic"
                  value={topic}
                  onChange={(v) => {
                    setTopic(v);
                    setSide(null);
                  }}
                  options={topics.map((t) => t.title)}
                  inputStyle={input(topicErr ? "var(--accent)" : "rgb(var(--fg-rgb) / .14)")}
                />
                {topic.trim() && !known && (
                  <p style={{ margin: 0, fontSize: 17, color: "var(--fg2)" }}>
                    {topicErr ? <strong style={{ color: "var(--error-text)" }}>{topicErr} </strong> : "No one has asked this yet. "}
                    <button
                      type="button"
                      onClick={() => setAsking(true)}
                      style={{ font: "inherit", fontWeight: 700, color: "var(--accent-text)", background: "none", border: 0, padding: 0, cursor: "pointer" }}
                    >
                      Ask it as a question →
                    </button>
                  </p>
                )}
                {!topic.trim() && topicErr && (
                  <span role="alert" style={{ fontSize: 16, color: "var(--error-text)", fontWeight: 700 }}>
                    {topicErr}
                  </span>
                )}
              </div>
              {known && (
                <fieldset style={{ border: 0, margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
                  <legend style={{ ...label, padding: 0, marginBottom: 10 }}>Which side is closest to yours?</legend>
                  <span style={help}>Your answer joins that side. Not sure? Write it first and we&apos;ll suggest one.</span>
                  <div role="radiogroup" aria-label="Side" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,230px),1fr))", gap: 8 }}>
                    {known.groups.map((g, i) => {
                      const on = chosen === i;
                      return (
                        <button
                          key={g.name}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => setSide(i)}
                          className={on ? undefined : "liquid-glass"}
                          style={{
                            display: "grid",
                            gap: 4,
                            textAlign: "left",
                            font: "inherit",
                            color: "var(--fg)",
                            background: on ? "rgb(255 122 77 / .14)" : undefined,
                            border: on ? "1px solid var(--accent)" : 0,
                            borderRadius: 16,
                            padding: "12px 14px",
                            cursor: "pointer",
                          }}
                        >
                          <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 8px" }}>
                            <strong style={{ fontSize: 17 }}>{g.name}</strong>
                            {on && side === null && (
                              <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".1em", textTransform: "uppercase", color: "var(--accent-text)" }}>Suggested</span>
                            )}
                          </span>
                          <span style={{ fontSize: 14, color: "var(--fg3)" }}>{g.summary}</span>
                          <ClaimBadge kind={g.claim} style={{ justifySelf: "start", fontSize: 10, padding: "2px 7px", marginTop: 2 }} />
                        </button>
                      );
                    })}
                  </div>
                  {sideErr && (
                    <span role="alert" style={{ fontSize: 16, color: "var(--error-text)", fontWeight: 700 }}>
                      {sideErr}
                    </span>
                  )}
                </fieldset>
              )}
              <div style={field}>
                <label htmlFor="f-view" style={label}>
                  Your viewpoint
                </label>
                <span id="f-view-help" style={help}>
                  One sentence. What is your answer?
                </span>
                <input
                  id="f-view"
                  value={view}
                  onChange={(e) => setView(e.target.value)}
                  maxLength={140}
                  aria-describedby="f-view-help"
                  aria-invalid={!!viewErr}
                  placeholder="e.g. Small plates and long walks."
                  style={input(viewErr ? "var(--accent)" : "rgb(var(--fg-rgb) / .14)")}
                />
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 16 }}>
                  <span role="alert" style={{ color: "var(--error-text)", fontWeight: 700 }}>
                    {viewErr}
                  </span>
                  <span style={{ color: "var(--fg3)" }}>{view.length} / 140</span>
                </div>
              </div>
              <div style={field}>
                <label htmlFor="f-exp" style={label}>
                  Why do you think so?
                </label>
                <span id="f-exp-help" style={help}>
                  Explain from your life, your work or what you have read.
                </span>
                <textarea
                  id="f-exp"
                  rows={6}
                  value={exp}
                  onChange={(e) => setExp(e.target.value)}
                  aria-describedby="f-exp-help"
                  aria-invalid={!!expErr}
                  placeholder="e.g. We walked to the market every morning and ate from small plates…"
                  style={{ ...input(expErr ? "var(--accent)" : "rgb(var(--fg-rgb) / .14)"), lineHeight: 1.5, resize: "vertical" }}
                ></textarea>
                <span role="alert" style={{ fontSize: 16, color: "var(--error-text)", fontWeight: 700 }}>
                  {expErr}
                </span>
              </div>
              <div style={field}>
                <label htmlFor="f-src" style={label}>
                  Source <span style={{ fontWeight: 400, color: "var(--fg3)" }}>(optional)</span>
                </label>
                <input
                  id="f-src"
                  value={src}
                  onChange={(e) => setSrc(e.target.value)}
                  placeholder="A link, a book, or “my own experience”"
                  style={input("transparent")}
                />
              </div>
              <fieldset
                style={{ border: 0, margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 14 }}
              >
                <legend style={{ padding: 0, marginBottom: 14, fontSize: 19, fontWeight: 700 }}>
                  I am a… <span style={{ fontWeight: 400, color: "var(--fg3)" }}>(optional)</span>
                </legend>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                  {ROLES.map((r) => {
                    const on = role === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRole(on ? null : r)}
                        aria-pressed={on}
                        style={{
                          font: "inherit",
                          fontSize: 18,
                          borderRadius: 999,
                          padding: "11px 20px",
                          cursor: "pointer",
                          border: `1px solid ${on ? "var(--accent)" : "rgb(var(--fg-rgb) / .4)"}`,
                          background: on ? "var(--accent)" : "transparent",
                          color: on ? "var(--on-accent)" : "var(--fg)",
                          fontWeight: on ? 700 : 400,
                        }}
                      >
                        {r}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <label htmlFor="sv-country" style={{ fontSize: 19, fontWeight: 700 }}>
                  Where are you from? <span style={{ fontWeight: 400, color: "var(--fg3)" }}>(optional)</span>
                </label>
                <CountrySelect id="sv-country" value={country} onChange={setCountry} style={{ ...input("transparent"), maxWidth: 360 }} />
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "18px 24px", paddingTop: 8 }}>
                <button
                  type="submit"
                  disabled={saving}
                  className="hv-accent-bg"
                  style={{
                    opacity: saving ? 0.7 : 1,
                    font: "inherit",
                    fontSize: 20,
                    fontWeight: 700,
                    color: "var(--on-accent)",
                    background: "var(--accent)",
                    border: 0,
                    borderRadius: 999,
                    padding: "18px 34px",
                    cursor: "pointer",
                  }}
                >
                  {saving ? "Saving…" : "Share my viewpoint →"}
                </button>
                <span style={{ fontSize: 17, color: "var(--fg3)" }}>
                  {!accounts
                    ? "Accounts aren't connected yet, so this is a preview: nothing is saved."
                    : user
                      ? editing
                        ? `You already answered this topic, ${user.name}. Saving updates your answer.`
                        : `Sharing as ${user.name}. Sharing again on the same topic replaces your answer.`
                      : "You will be asked to sign in at the end."}
                </span>
              </div>
              {saveError && (
                <p role="alert" style={{ margin: 0, fontSize: 17, color: "var(--error-text)", fontWeight: 700 }}>
                  {saveError}
                </p>
              )}
            </form>
          </div>

          <aside aria-label="Tips" style={{ display: "flex", flexDirection: "column", gap: 36, paddingTop: 12 }}>
            <div style={{ maxWidth: 420, width: "100%", alignSelf: "center" }}>
              <div
                style={{
                  aspectRatio: "3/4",
                  borderRadius: "999px 999px 0 0",
                  overflow: "hidden",
                  background: "var(--surface)",
                }}
              >
                <img
                  src="/assets/images/jean-francois-millet-el-angelus-museo-de-orsay-1857-1859-oleo-sobre-li.jpg"
                  alt="Millet's The Angelus: two farm workers pausing in a field at dusk"
                  style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 50%", display: "block" }}
                />
              </div>
              <p style={{ margin: "12px 0 0", fontSize: 15, color: "var(--fg3)" }}>
                Jean-François Millet, The Angelus, 1857–59
              </p>
            </div>
            <div>
              <p style={{ ...eyebrow, margin: "0 0 8px" }}>A good viewpoint</p>
              <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
                <li style={tipRow}>
                  <span style={tipNum}>01</span>
                  <span style={{ fontSize: 19 }}>Gives one clear answer to the question.</span>
                </li>
                <li style={tipRow}>
                  <span style={tipNum}>02</span>
                  <span style={{ fontSize: 19 }}>Says how you know it: what you saw, did or read.</span>
                </li>
                <li style={{ display: "flex", gap: 18, padding: "18px 0" }}>
                  <span style={tipNum}>03</span>
                  <span style={{ fontSize: 19 }}>Is kind to the other sides, even when you disagree.</span>
                </li>
              </ol>
            </div>
          </aside>
        </section>
      ) : (
        <section
          aria-live="polite"
          style={{ padding: "110px 0", textAlign: "center", maxWidth: 820, margin: "0 auto" }}
        >
          <div
            style={{
              width: 220,
              aspectRatio: "1",
              margin: "0 auto 40px",
              borderRadius: "50%",
              overflow: "hidden",
              border: "1px solid rgb(255 122 77 / .6)",
              padding: 8,
            }}
          >
            <img
              src="/assets/images/pieter-bruegel-de-oude-de-val-van-icarus.jpg"
              alt=""
              style={{
                width: "100%",
                height: "100%",
                borderRadius: "50%",
                objectFit: "cover",
                objectPosition: "70% 40%",
                display: "block",
              }}
            />
          </div>
          <h1
            style={{
              margin: 0,
              fontFamily: SERIF,
              fontWeight: 500,
              fontSize: "clamp(54px,7vw,100px)",
              lineHeight: 0.95,
              color: "var(--fg)",
            }}
          >
            Thank you <span style={tilde}>~</span>
          </h1>
          <p style={{ margin: "26px 0 0", fontSize: 22, color: "var(--fg2)" }}>
            {accounts
              ? `Your viewpoint is now part of “${known?.groups[chosen ?? 0]?.name ?? topic}” on “${topic}”. Others can read it, agree with it, and add their own.`
              : `This was a preview: accounts aren't connected yet, so your viewpoint on “${topic}” wasn't saved.`}
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 16, marginTop: 38 }}>
            <Link
              href={known ? topicHref(known.slug, chosen ?? undefined) : "/topics"}
              className="hv-accent-btn"
              style={{
                fontSize: 19,
                fontWeight: 700,
                color: "var(--on-accent)",
                background: "var(--accent)",
                borderRadius: 999,
                padding: "16px 28px",
              }}
            >
              See every side →
            </Link>
            <button
              type="button"
              onClick={() => {
                setDone(false);
                setView("");
                setExp("");
                setSrc("");
                setTried(false);
              }}
              style={{
                font: "inherit",
                fontSize: 19,
                fontWeight: 700,
                color: "var(--fg)",
                background: "transparent",
                border: "1px solid rgb(var(--fg-rgb) / .45)",
                borderRadius: 999,
                padding: "15px 27px",
                cursor: "pointer",
              }}
            >
              Share another
            </button>
          </div>
        </section>
      )}

      <CompactFooter />
    </PageShell>
  );
}
