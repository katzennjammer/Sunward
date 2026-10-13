"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { CreateTopicDialog } from "@/components/CreateTopic";
import { CountrySelect } from "@/components/CountrySelect";
import { usePrefs } from "@/components/PrefsProvider";
import { Avatar } from "@/components/explore/panels";
import { topicHref } from "@/data/content";
import { timeAgo, topicStatLine, type TopicListItem } from "@/data/topics/list";
import { useFollows } from "@/lib/follows";
import { useContribution, useSearchHistory } from "@/lib/me";
import { answerHref } from "@/lib/notifications";
import { getSupabase } from "@/lib/supabase/client";
import { HEADER_SERIF, tilde } from "@/lib/styles";
import { PaintingDot } from "./rails";

/* The signed-in home's own parts: greeting, the ask box, "pick up where you left off" and the "For you" feed. */

const action: CSSProperties = {
  flex: "1 1 0",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  minWidth: 0,
  font: "inherit",
  fontSize: 15,
  fontWeight: 600,
  color: "var(--fg2)",
  background: "none",
  border: 0,
  borderRadius: 10,
  padding: "8px 6px",
  cursor: "pointer",
  whiteSpace: "nowrap",
};

/** A one-time nudge for people who haven't said where they're from. */
export function CountryNudge() {
  const { user, refreshProfile } = usePrefs();
  const [code, setCode] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "saving" | "done" | "hidden">("idle");
  if (!user || user.country || state === "hidden") return null;
  if (state === "done") return null;
  const save = async () => {
    const supabase = getSupabase();
    if (!supabase || !code) return;
    setState("saving");
    const { error } = await supabase.from("profiles").update({ country: code }).eq("id", user.id);
    if (error) return setState("idle");
    setState("done");
    await refreshProfile();
  };
  return (
    <section aria-label="Where are you from?" className="liquid-glass" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 12px", borderRadius: 14, padding: "10px 14px", marginBottom: 16, fontSize: 15 }}>
      <label htmlFor="nudge-country" style={{ fontWeight: 600 }}>
        Where are you from?
      </label>
      <CountrySelect id="nudge-country" value={code} onChange={setCode} style={{ font: "inherit", fontSize: 14, color: "var(--field-fg)", background: "var(--field-bg)", border: "1px solid rgb(var(--fg-rgb) / .2)", borderRadius: 8, padding: "6px 8px", maxWidth: 220 }} />
      <button type="button" disabled={!code || state === "saving"} onClick={save} style={{ font: "inherit", fontSize: 14, fontWeight: 700, color: "var(--on-accent)", background: "var(--accent)", border: 0, borderRadius: 999, padding: "6px 14px", cursor: "pointer", opacity: code ? 1 : 0.5 }}>
        Save
      </button>
      <span style={{ fontSize: 13, color: "var(--fg3)" }}>Shown next to your answers, so people see where knowledge comes from.</span>
      <button type="button" onClick={() => setState("hidden")} aria-label="Not now" style={{ marginLeft: "auto", font: "inherit", fontSize: 13, color: "var(--fg3)", background: "none", border: 0, cursor: "pointer" }}>
        Not now
      </button>
    </section>
  );
}

/** Like Facebook's "What's on your mind?": one tap to ask, share what you know, or play. */
export function AskBox() {
  const { user } = usePrefs();
  const [open, setOpen] = useState(false);
  const icon = (d: ReactNode, color: string) => (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {d}
    </svg>
  );
  return (
    <section aria-label="Ask or share" className="liquid-glass" style={{ borderRadius: 18, padding: "12px 14px 6px", marginBottom: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <Avatar name={user?.name ?? "?"} size={40} />
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="sw-askbox"
          style={{
            flex: 1,
            minWidth: 0,
            textAlign: "left",
            font: "inherit",
            fontSize: 16,
            color: "var(--fg3)",
            background: "rgb(var(--fg-rgb) / .06)",
            border: 0,
            borderRadius: 999,
            padding: "11px 16px",
            cursor: "pointer",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {`What do you want to know${user ? `, ${user.name}` : ""}?`}
        </button>
      </div>
      <div style={{ display: "flex", gap: 4, marginTop: 10, paddingTop: 6, borderTop: "1px solid rgb(var(--fg-rgb) / .12)" }}>
        <button type="button" onClick={() => setOpen(true)} className="sw-drawer-link" style={action}>
          {icon(<><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6M12 17h.01" /></>, "#e0892b")}
          <span className="sw-long">Ask a question</span>
          <span className="sw-short">Ask</span>
        </button>
        <Link href="/share" className="sw-drawer-link" style={action}>
          {icon(<path d="M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z" />, "#3c9d5d")}
          <span className="sw-long">Share what you know</span>
          <span className="sw-short">Share</span>
        </Link>
        <Link href="/play" className="sw-drawer-link sw-hide-phone" style={action}>
          {icon(<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5" /></>, "#e0392b")}
          Daily game
        </Link>
      </div>
      {open && <CreateTopicDialog query="" onClose={() => setOpen(false)} />}
    </section>
  );
}

const fmt = (n: number) => n.toLocaleString("en-US");

// The hour is only known in the browser (the visitor's time zone).
const hour = () => new Date().getHours();
const noSubscribe = () => () => {};

export function Greeting() {
  const { user } = usePrefs();
  const h = useSyncExternalStore(noSubscribe, hour, () => -1);
  const c = useContribution(user?.id);
  const hello = h < 0 ? "Welcome back" : h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  const facts = c
    ? [
        `${fmt(c.answers)} ${c.answers === 1 ? "answer" : "answers"}`,
        `${fmt(c.agrees_received)} ${c.agrees_received === 1 ? "person agrees" : "people agree"} with you`,
        `${fmt(c.supports)} backing a hard truth`,
      ]
    : [];
  return (
    <section aria-labelledby="hello-title" style={{ marginBottom: 14 }}>
      <h1 id="hello-title" style={{ margin: 0, fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: "clamp(30px,2.6vw,40px)", lineHeight: 1.05, letterSpacing: "-.02em" }}>
        {`${hello}${user ? `, ${user.name}` : ""} `}
        <span style={tilde}>~</span>
      </h1>
      {facts.length > 0 && <p style={{ margin: "4px 0 0", fontSize: 15, color: "var(--fg3)" }}>{facts.join(" · ")}</p>}
    </section>
  );
}

/** Topics you searched for but haven't answered yet. */
export function PickUp({ topics }: { topics: TopicListItem[] }) {
  const { user } = usePrefs();
  const history = useSearchHistory(user?.id, 30);
  const [answered, setAnswered] = useState<Set<string> | null>(null);
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase || !user) return;
    let live = true;
    supabase
      .from("answers")
      .select("topic_slug")
      .eq("user_id", user.id)
      .then(({ data }) => {
        if (live) setAnswered(new Set(((data ?? []) as { topic_slug: string }[]).map((r) => r.topic_slug)));
      });
    return () => {
      live = false;
    };
  }, [user]);
  if (!history.items || !answered) return null;
  const bySlug = new Map(topics.map((t) => [t.slug, t]));
  const seen = new Set<string>();
  const picks = history.items
    .filter((h) => h.topic_slug && bySlug.has(h.topic_slug) && !answered.has(h.topic_slug) && !seen.has(h.topic_slug) && seen.add(h.topic_slug))
    .slice(0, 3)
    .map((h) => ({ h, t: bySlug.get(h.topic_slug!)! }));
  if (!picks.length) return null;
  return (
    <section aria-labelledby="pickup-title" style={{ marginBottom: 16 }}>
      <h2 id="pickup-title" style={{ margin: "0 0 10px", fontSize: 12, fontWeight: 700, letterSpacing: ".12em", textTransform: "uppercase", color: "var(--fg3)" }}>
        Pick up where you left off
      </h2>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,220px),1fr))", gap: 10 }}>
        {picks.map(({ h, t }) => (
          <li key={t.slug} className="liquid-glass" style={{ borderRadius: 18, padding: "14px 16px", display: "grid", gap: 6 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <PaintingDot t={t} size={28} />
              <Link href={topicHref(t.slug)} style={{ fontSize: 16, fontWeight: 600, color: "var(--fg)", lineHeight: 1.25 }}>
                {t.title}
              </Link>
            </span>
            <span style={{ fontSize: 13, color: "var(--fg3)" }} suppressHydrationWarning>{`You searched “${h.query}” ${timeAgo(h.created_at)}`}</span>
            <Link href={`/share?t=${t.slug}`} style={{ fontSize: 14, fontWeight: 700 }}>
              Add your answer →
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

type FeedItem = {
  kind: "hard_truth" | "answer" | "reply";
  topic_slug: string;
  topic_title: string;
  actor_id: string | null;
  actor_name: string | null;
  text: string;
  answer_id: number | null;
  created_at: string;
};

/** New hard truths and answers on your topics, and replies to you. */
export function ForYouFeed({ topics }: { topics: TopicListItem[] }) {
  const { user } = usePrefs();
  const [items, setItems] = useState<FeedItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [limit, setLimit] = useState(30);
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase || !user) return;
    let live = true;
    supabase.rpc("my_feed", { p_limit: limit }).then(({ data, error }) => {
      if (!live) return;
      if (error) setFailed(true);
      else setItems(data as FeedItem[]);
    });
    return () => {
      live = false;
    };
  }, [user, limit]);
  const bySlug = new Map(topics.map((t) => [t.slug, t]));

  if (failed)
    return <Empty>Your personal feed isn&apos;t switched on yet. (For the site owner: run the replies migration, see SUPABASE_SETUP.md.)</Empty>;
  if (!items) return <Empty>Loading what&apos;s new for you…</Empty>;
  if (!items.length) return <NothingNew topics={topics} />;

  return (
    <>
      <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
        {items.map((it, i) => {
          const t = bySlug.get(it.topic_slug);
          const href = it.answer_id ? answerHref(it.topic_slug, it.answer_id) : `${topicHref(it.topic_slug)}#hard-truth`;
          const what =
            it.kind === "hard_truth" ? "New hard truth on" : it.kind === "answer" ? `${it.actor_name} answered` : `${it.actor_name} replied on`;
          return (
            <li key={`${it.kind}-${it.answer_id ?? ""}-${it.created_at}-${i}`}>
              <Link href={href} className="liquid-glass sw-ext" style={{ display: "flex", gap: 14, borderRadius: 20, padding: "16px 18px", color: "var(--fg)" }}>
                {it.kind === "hard_truth" ? (
                  t ? (
                    <PaintingDot t={t} size={36} />
                  ) : (
                    <span aria-hidden="true" style={{ width: 36 }} />
                  )
                ) : (
                  <Avatar name={it.actor_name ?? "?"} size={36} />
                )}
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span style={{ display: "block", fontSize: 13, color: "var(--fg3)" }} suppressHydrationWarning>
                    <span style={{ color: it.kind === "hard_truth" ? "var(--accent-text)" : "var(--fg2)", fontWeight: 600 }}>{what}</span>{" "}
                    {it.topic_title} · {timeAgo(it.created_at)}
                  </span>
                  <span className="sw-post-title sw-clamp-2" style={{ marginTop: 4, fontSize: 17, lineHeight: 1.4, fontWeight: it.kind === "hard_truth" ? 600 : 500 }}>
                    {it.kind === "reply" ? `“${it.text}”` : it.text}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
      {items.length >= limit && limit < 100 && (
        <button
          type="button"
          onClick={() => setLimit((l) => Math.min(100, l + 30))}
          className="liquid-glass"
          style={{ marginTop: 14, font: "inherit", fontSize: 16, fontWeight: 600, color: "var(--fg)", border: 0, borderRadius: 999, padding: "10px 20px", cursor: "pointer" }}
        >
          Show more
        </button>
      )}
    </>
  );
}

/** Empty "For you": what it will show, the topics you follow, and a way to find more. */
function NothingNew({ topics }: { topics: TopicListItem[] }) {
  const follows = useFollows();
  const followed = topics.filter((t) => follows.topics.has(t.slug));
  return (
    <div className="liquid-glass" style={{ borderRadius: 22, padding: "24px 22px" }}>
      <p style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>Nothing new yet</p>
      <p style={{ margin: "6px 0 0", fontSize: 16, color: "var(--fg2)" }}>
        When someone answers a topic you follow or answered, when its hard truth changes, or when someone replies to you, it shows up here.
      </p>
      {followed.length > 0 && (
        <>
          <p style={{ margin: "18px 0 8px", fontSize: 12, fontWeight: 700, letterSpacing: ".12em", textTransform: "uppercase", color: "var(--fg3)" }}>
            Topics you follow
          </p>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
            {followed.slice(0, 5).map((t) => (
              <li key={t.slug} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 12px" }}>
                <PaintingDot t={t} size={28} />
                <Link href={topicHref(t.slug)} style={{ fontSize: 16, color: "var(--fg)", fontWeight: 600 }}>
                  {t.title}
                </Link>
                <span style={{ fontSize: 14, color: "var(--fg3)" }}>{topicStatLine(t)}</span>
                <Link href={`/share?t=${t.slug}`} style={{ fontSize: 14, fontWeight: 700 }}>
                  Answer →
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <Link
        href="/?sort=hot#feed"
        className="liquid-glass"
        style={{ display: "inline-block", marginTop: 18, fontSize: 15, fontWeight: 600, color: "var(--fg)", borderRadius: 999, padding: "8px 16px" }}
      >
        See what&apos;s hot
      </Link>
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="liquid-glass" style={{ borderRadius: 22, padding: "24px 22px", fontSize: 17, color: "var(--fg2)" }}>
      {children}
    </div>
  );
}
