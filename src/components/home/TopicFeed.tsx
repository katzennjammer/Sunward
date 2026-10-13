"use client";

import Link from "next/link";
import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { FollowTopicButton } from "@/components/FollowTopicButton";
import { usePrefs } from "@/components/PrefsProvider";
import { topicHref } from "@/data/content";
import { MIN_ANSWERS, TRUTH_STATUS } from "@/data/topics/types";
import { TruthBadge } from "@/components/explore/claims";
import { heldFor, sortTopics, timeAgo, type FeedSort, type TopicListItem } from "@/data/topics/list";
import { useFollows } from "@/lib/follows";
import { HEADER_SERIF } from "@/lib/styles";
import { PaintingDot } from "./rails";

export type FeedTab = FeedSort | "following" | "foryou";
const TABS: { id: FeedTab; label: string; note: string }[] = [
  { id: "foryou", label: "For you", note: "What's new on the topics you follow or answered" },
  { id: "hot", label: "Hot", note: "Most answered and followed this week" },
  { id: "new", label: "New", note: "Newest topics first" },
  { id: "top", label: "Top", note: "Strongest agreement first" },
  { id: "reliable", label: "Most reliable", note: "Hard truths that have held the longest" },
  { id: "disputed", label: "Disputed", note: "Where people are most split" },
  { id: "following", label: "Following", note: "Topics you follow" },
];
const PAGE = 12;
const fmt = (n: number) => n.toLocaleString("en-US");
const recent = (iso: string | null, days: number) => !!iso && Date.now() - new Date(iso).getTime() < days * 864e5;

/**
 * The home feed: every topic as a post, sorted Hot / New / Top / Disputed, or
 * only the topics you follow, with category chips. Signed-in people also get
 * "For you" (passed in as `forYou`) as the first tab.
 */
export function TopicFeed({ topics, forYou, initialTab, initialCat }: { topics: TopicListItem[]; forYou?: ReactNode; initialTab?: FeedTab; initialCat?: string | null }) {
  const { user, openSignin } = usePrefs();
  const follows = useFollows();
  const tabs = forYou ? TABS : TABS.filter((t) => t.id !== "foryou");
  const [tab, setTab] = useState<FeedTab>(initialTab && tabs.some((t) => t.id === initialTab) ? initialTab : tabs[0].id);
  const [cat, setCat] = useState<string | null>(initialCat ?? null);
  const [limit, setLimit] = useState(PAGE);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const categories = useMemo(() => [...new Set(topics.map((t) => t.category))], [topics]);
  const list = useMemo(() => {
    let l = cat ? topics.filter((t) => t.category === cat) : topics;
    if (tab === "following") l = l.filter((t) => follows.topics.has(t.slug));
    return sortTopics(l, tab === "following" || tab === "foryou" ? "hot" : tab);
  }, [topics, tab, cat, follows.topics]);

  // Keep the address in step, so a sort or category can be shared and survives Back.
  const remember = (nextTab: FeedTab, nextCat: string | null) => {
    const u = new URL(window.location.href);
    if (nextTab === tabs[0].id) u.searchParams.delete("sort");
    else u.searchParams.set("sort", nextTab);
    if (nextCat) u.searchParams.set("cat", nextCat);
    else u.searchParams.delete("cat");
    window.history.replaceState(window.history.state, "", u);
  };
  const pick = (i: number) => {
    setTab(tabs[i].id);
    setLimit(PAGE);
    remember(tabs[i].id, cat);
  };
  const onKey = (e: KeyboardEvent) => {
    const at = tabs.findIndex((t) => t.id === tab);
    const n = tabs.length;
    const next = e.key === "ArrowRight" ? (at + 1) % n : e.key === "ArrowLeft" ? (at - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    pick(next);
    tabRefs.current[next]?.focus();
  };

  const pill = (on: boolean): CSSProperties => ({
    flex: "none",
    font: "inherit",
    fontSize: 15,
    fontWeight: 600,
    border: 0,
    borderRadius: 999,
    padding: "8px 16px",
    cursor: "pointer",
    whiteSpace: "nowrap",
    color: on ? "var(--bg)" : "var(--fg)",
    background: on ? "var(--fg)" : "transparent",
  });

  return (
    <div>
      <div role="tablist" aria-label="Sort topics" onKeyDown={onKey} className="liquid-glass sw-chips" style={{ display: "inline-flex", maxWidth: "100%", padding: 4, borderRadius: 999, gap: 2 }}>
        {tabs.map((t, i) => {
          const on = t.id === tab;
          return (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`feed-tab-${t.id}`}
              aria-selected={on}
              aria-controls="feed-panel"
              tabIndex={on ? 0 : -1}
              title={t.note}
              onClick={() => pick(i)}
              style={pill(on)}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {categories.length > 1 && tab !== "foryou" && (
        <div className="sw-chips" role="group" aria-label="Category" style={{ marginTop: 14 }}>
          {[null, ...categories].map((c) => {
            const on = cat === c;
            return (
              <button
                key={c ?? "all"}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setCat(c);
                  setLimit(PAGE);
                  remember(tab, c);
                }}
                className={on ? undefined : "liquid-glass"}
                style={{ ...pill(on), background: on ? "var(--fg)" : undefined, fontSize: 14, fontWeight: 500, padding: "6px 14px" }}
              >
                {c ?? "All"}
              </button>
            );
          })}
        </div>
      )}

      <div id="feed-panel" role="tabpanel" aria-labelledby={`feed-tab-${tab}`} style={{ marginTop: 18 }}>
        {tab === "foryou" ? (
          forYou
        ) : tab === "following" && !user ? (
          <Empty>
            Follow topics to see them here and get a message when their hard truth changes.{" "}
            <button type="button" onClick={() => openSignin()} style={linkBtn}>
              Sign in →
            </button>
          </Empty>
        ) : tab === "following" && list.length === 0 ? (
          <Empty>{follows.ready ? "You don’t follow any topics yet. Press Follow on any topic in Hot or New." : "Loading the topics you follow…"}</Empty>
        ) : list.length === 0 ? (
          <Empty>No topics here yet.</Empty>
        ) : (
          <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 12 }}>
            {list.slice(0, limit).map((t) => (
              <li key={t.slug}>
                <TopicPost t={t} />
              </li>
            ))}
          </ol>
        )}
        {tab !== "foryou" && list.length > limit && (
          <button
            type="button"
            onClick={() => setLimit((l) => l + PAGE)}
            className="liquid-glass"
            style={{ marginTop: 16, font: "inherit", fontSize: 16, fontWeight: 600, color: "var(--fg)", border: 0, borderRadius: 999, padding: "10px 20px", cursor: "pointer" }}
          >
            Show more topics
          </button>
        )}
      </div>
    </div>
  );
}

const linkBtn: CSSProperties = {
  font: "inherit",
  fontWeight: 700,
  color: "var(--accent-text)",
  background: "none",
  border: 0,
  padding: 0,
  cursor: "pointer",
};

function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="liquid-glass" style={{ borderRadius: 22, padding: "26px 24px", fontSize: 18, color: "var(--fg2)" }}>
      {children}
    </div>
  );
}

/** What happened most recently on a topic, for the post's top line. */
function activity(t: TopicListItem) {
  if (recent(t.truthUpdatedAt, 14)) return { text: `New hard truth · ${timeAgo(t.truthUpdatedAt)}`, fresh: true };
  if (t.status === "hard_truth" && t.heldSince) return { text: `Hard truth for ${heldFor(t.heldSince)}`, fresh: false };
  if (t.lastActivity) return { text: `Last answer ${timeAgo(t.lastActivity)}`, fresh: false };
  if (recent(t.createdAt, 14)) return { text: `New topic · ${timeAgo(t.createdAt)}`, fresh: true };
  return { text: "Waiting for its first answer", fresh: false };
}

const actionPill: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 7,
  fontSize: 14,
  fontWeight: 600,
  color: "var(--fg)",
  borderRadius: 999,
  padding: "7px 14px",
};

/** One topic in the feed, like a post: who/when line, the question, its hard truth, the sides, then actions. */
function TopicPost({ t }: { t: TopicListItem }) {
  const href = topicHref(t.slug);
  const act = activity(t);
  const max = Math.max(1, ...t.perSide);
  return (
    <article className="liquid-glass sw-post" aria-labelledby={`post-${t.slug}`}>
      <p style={{ margin: 0, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 10px", fontSize: 13, color: "var(--fg3)" }}>
        <PaintingDot t={t} size={26} />
        <span style={{ fontWeight: 700, color: "var(--fg2)" }}>{t.category}</span>
        <span aria-hidden="true">•</span>
        <span suppressHydrationWarning style={act.fresh ? { color: "var(--accent-text)", fontWeight: 600 } : undefined}>
          {act.text}
        </span>
        {t.followers > 0 && <span className="sw-hide-phone">{`· ${fmt(t.followers)} following`}</span>}
      </p>
      <h3 id={`post-${t.slug}`} style={{ margin: "10px 0 0", fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: "clamp(26px,2.4vw,32px)", lineHeight: 1.05, letterSpacing: "-.01em" }}>
        <Link href={href} className="sw-post-title" style={{ color: "var(--fg)" }}>
          {t.title}
        </Link>
      </h3>
      <p className="sw-clamp-3" style={{ margin: "8px 0 0", fontSize: 17, lineHeight: 1.45, color: "var(--fg2)" }}>
        <span style={{ fontWeight: 600, color: "var(--fg)" }}>{t.status === "draft" ? "Draft hard truth: " : "Hard truth: "}</span>
        {t.hardTruth}
      </p>

      {/* The sides, each a bar as long as its share of the answers. */}
      <ul aria-label={`${t.groups} sides`} className="sw-post-sides" style={{ listStyle: "none", margin: "12px 0 0", padding: 0, display: "flex", flexWrap: "wrap", gap: "6px 14px" }}>
        {t.sideNames.slice(0, 6).map((name, i) => (
          <li key={name} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--fg3)" }}>
            <span aria-hidden="true" style={{ width: 4 + (t.perSide[i] / max) * 26, height: 4, borderRadius: 2, background: t.perSide[i] ? "rgb(var(--fg-rgb) / .7)" : "rgb(var(--fg-rgb) / .2)" }} />
            {name}
            {t.perSide[i] > 0 && <span style={{ color: "var(--fg4)" }}>{fmt(t.perSide[i])}</span>}
          </li>
        ))}
        {t.sideNames.length > 3 && (
          <li className="sw-post-more" aria-hidden="true" style={{ fontSize: 13, color: "var(--fg4)" }}>
            {`+${Math.min(t.sideNames.length, 6) - 3} more`}
          </li>
        )}
      </ul>

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 14 }}>
        <Link href={`${href}#answers-title`} className="liquid-glass" style={actionPill} aria-label={`${fmt(t.answers)} answers on “${t.title}”`}>
          <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
          </svg>
          {fmt(t.answers)}
        </Link>
        {t.status !== "draft" ? (
          <span className="liquid-glass" style={actionPill} title={TRUTH_STATUS[t.status].explain}>
            <TruthBadge status={t.status} style={{ fontSize: 10, padding: "3px 8px" }} />
            {`${t.agreePct}%`}
          </span>
        ) : (
          <span className="liquid-glass" style={{ ...actionPill, fontWeight: 500, color: "var(--fg3)" }} title={TRUTH_STATUS.draft.explain}>
            {`${fmt(t.people)}/${MIN_ANSWERS} to measure`}
          </span>
        )}
        <FollowTopicButton slug={t.slug} title={t.title} compact />
        <Link href={`/share?t=${t.slug}`} className="hv-accent-bg" style={{ ...actionPill, color: "var(--on-accent)", background: "var(--accent)" }}>
          Answer
        </Link>
      </div>
    </article>
  );
}
