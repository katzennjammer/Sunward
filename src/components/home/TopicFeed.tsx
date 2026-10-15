"use client";

import Link from "next/link";
import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { FollowTopicButton } from "@/components/FollowTopicButton";
import { usePrefs } from "@/components/PrefsProvider";
import { categoryHref, topicHref } from "@/data/content";
import { MIN_ANSWERS, TRUTH_STATUS } from "@/data/topics/types";
import { TruthBadge } from "@/components/explore/claims";
import { heldFor, sortTopics, timeAgo, type FeedSort, type TopicListItem } from "@/data/topics/list";
import { useFollows } from "@/lib/follows";
import { HEADER_SERIF } from "@/lib/styles";
import { FeedVote, PostShare, TopAnswer } from "./PostParts";
import { PaintingDot } from "./PaintingDot";

export type FeedTab = FeedSort | "following" | "foryou";
type View = "foryou" | "all" | "following";
const VIEWS: { id: View; label: string }[] = [
  { id: "foryou", label: "For you" },
  { id: "all", label: "All topics" },
  { id: "following", label: "Following" },
];
const SORTS: { id: FeedSort; label: string }[] = [
  { id: "hot", label: "Hot" },
  { id: "new", label: "New" },
  { id: "top", label: "Top" },
  { id: "reliable", label: "Most reliable" },
  { id: "disputed", label: "Disputed" },
];
const PAGE = 12;
const fmt = (n: number) => n.toLocaleString("en-US");
const recent = (iso: string | null, days: number) => !!iso && Date.now() - new Date(iso).getTime() < days * 864e5;

const menu: CSSProperties = {
  font: "inherit",
  fontSize: 14,
  fontWeight: 600,
  color: "var(--fg)",
  background: "transparent",
  border: "1px solid rgb(var(--fg-rgb) / .2)",
  borderRadius: 8,
  padding: "6px 8px",
  cursor: "pointer",
  maxWidth: 180,
};

/**
 * The home feed: For you (signed in), All topics or Following, with a sort
 * and a category menu, like Reddit's and Facebook's. Signed-in people get
 * "For you" (passed in as `forYou`) first.
 */
export function TopicFeed({
  topics,
  forYou,
  initialTab,
  initialCat,
  heading,
  aside,
}: {
  topics: TopicListItem[];
  forYou?: ReactNode;
  initialTab?: FeedTab;
  initialCat?: string | null;
  /** Above the tabs, in the middle column. */
  heading?: ReactNode;
  /** The right-hand column on wide screens. */
  aside?: ReactNode;
}) {
  const { user, openSignin } = usePrefs();
  const follows = useFollows();
  const views = forYou ? VIEWS : VIEWS.filter((v) => v.id !== "foryou");
  const startView: View = initialTab === "following" ? "following" : initialTab === "foryou" || (!initialTab && forYou) ? (forYou ? "foryou" : "all") : "all";
  const [view, setView] = useState<View>(startView);
  const [sort, setSort] = useState<FeedSort>(SORTS.some((x) => x.id === initialTab) ? (initialTab as FeedSort) : "hot");
  const [cat, setCat] = useState<string | null>(initialCat ?? null);
  const [limit, setLimit] = useState(PAGE);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const categories = useMemo(() => [...new Set(topics.map((t) => t.category))], [topics]);
  const counts = useMemo(() => topics.reduce<Record<string, number>>((m, t) => ((m[t.category] = (m[t.category] ?? 0) + 1), m), {}), [topics]);
  const list = useMemo(() => {
    let l = cat ? topics.filter((t) => t.category === cat) : topics;
    if (view === "following") l = l.filter((t) => follows.topics.has(t.slug));
    return sortTopics(l, sort);
  }, [topics, view, sort, cat, follows.topics]);

  // Keep the address in step, so a view, sort or category can be shared and survives Back.
  const remember = (v: View, so: FeedSort, c: string | null) => {
    const u = new URL(window.location.href);
    const key = v === "all" ? so : v;
    if (v === views[0].id && so === "hot") u.searchParams.delete("sort");
    else u.searchParams.set("sort", key);
    if (c) u.searchParams.set("cat", c);
    else u.searchParams.delete("cat");
    window.history.replaceState(window.history.state, "", u);
  };
  const pick = (i: number) => {
    setView(views[i].id);
    setLimit(PAGE);
    remember(views[i].id, sort, cat);
  };
  const onKey = (e: KeyboardEvent) => {
    const at = views.findIndex((v) => v.id === view);
    const n = views.length;
    const next = e.key === "ArrowRight" ? (at + 1) % n : e.key === "ArrowLeft" ? (at - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    pick(next);
    tabRefs.current[next]?.focus();
  };

  // From the left-hand list: filter in place (For you has no categories, so switch to All topics).
  const pickCat = (c: string | null) => {
    const v = view === "foryou" ? "all" : view;
    setView(v);
    setCat(c);
    setLimit(PAGE);
    remember(v, sort, c);
    document.getElementById("feed")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="sw-feed-layout">
      {categories.length > 1 && (
        <nav className="sw-feed-left" aria-label="Categories">
          <p className="sw-rail-h">Categories</p>
          <ul>
            {[null, ...categories].map((c) => {
              const on = view !== "foryou" && cat === c;
              return (
                <li key={c ?? "all"}>
                  <button type="button" aria-current={on ? "true" : undefined} className={on ? "is-on" : undefined} onClick={() => pickCat(c)}>
                    <span>{c ?? "All categories"}</span>
                    <span className="sw-rail-n">{c ? counts[c] : topics.length}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <Link href="/topics" className="sw-rail-more">
            Browse every topic →
          </Link>
        </nav>
      )}
      <div className="sw-feed-main">
      {heading}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "8px 16px", borderBottom: "1px solid rgb(var(--fg-rgb) / .14)" }}>
        <div role="tablist" aria-label="Feed" onKeyDown={onKey} style={{ display: "flex", gap: 22 }}>
          {views.map((v, i) => {
            const on = v.id === view;
            return (
              <button
                key={v.id}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`feed-tab-${v.id}`}
                aria-selected={on}
                aria-controls="feed-panel"
                tabIndex={on ? 0 : -1}
                onClick={() => pick(i)}
                className="sw-feed-tab"
                style={{
                  font: "inherit",
                  fontSize: 16,
                  fontWeight: on ? 700 : 500,
                  color: on ? "var(--fg)" : "var(--fg3)",
                  background: "none",
                  border: 0,
                  borderBottom: `2px solid ${on ? "var(--fg)" : "transparent"}`,
                  padding: "10px 0 9px",
                  marginBottom: -1,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {v.label}
              </button>
            );
          })}
        </div>
        {view !== "foryou" && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, paddingBottom: 8 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--fg3)" }}>
              Sort
              <select
                value={sort}
                onChange={(e) => {
                  const so = e.target.value as FeedSort;
                  setSort(so);
                  setLimit(PAGE);
                  remember(view, so, cat);
                }}
                style={menu}
              >
                {SORTS.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.label}
                  </option>
                ))}
              </select>
            </label>
            {categories.length > 1 && (
              <label className="sw-feed-catpick" style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--fg3)" }}>
                <span className="sr-only">Category</span>
                <select
                  value={cat ?? ""}
                  onChange={(e) => {
                    const c = e.target.value || null;
                    setCat(c);
                    setLimit(PAGE);
                    remember(view, sort, c);
                  }}
                  style={menu}
                >
                  <option value="">All categories</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}
      </div>

      <div id="feed-panel" role="tabpanel" aria-labelledby={`feed-tab-${view}`} style={{ marginTop: 14 }}>
        {view === "foryou" ? (
          forYou
        ) : view === "following" && !user ? (
          <Empty>
            Follow topics to see them here and get a message when their hard truth changes.{" "}
            <button type="button" onClick={() => openSignin()} style={linkBtn}>
              Sign in →
            </button>
          </Empty>
        ) : view === "following" && list.length === 0 ? (
          <Empty>{follows.ready ? "You don’t follow any topics yet. Press Follow on any topic in All topics." : "Loading the topics you follow…"}</Empty>
        ) : list.length === 0 ? (
          <Empty>No topics here yet.</Empty>
        ) : (
          <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
            {list.slice(0, limit).map((t) => (
              <li key={t.slug}>
                <TopicPost t={t} />
              </li>
            ))}
          </ol>
        )}
        {view !== "foryou" && list.length > limit && (
          <button
            type="button"
            onClick={() => setLimit((l) => l + PAGE)}
            className="sw-card"
            style={{ marginTop: 16, font: "inherit", fontSize: 16, fontWeight: 600, color: "var(--fg)", border: 0, borderRadius: 999, padding: "10px 20px", cursor: "pointer" }}
          >
            Show more topics
          </button>
        )}
      </div>
      </div>
      {aside && <aside className="sw-feed-right">{aside}</aside>}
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
    <div className="sw-card" style={{ borderRadius: 14, padding: "26px 24px", fontSize: 18, color: "var(--fg2)" }}>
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
  font: "inherit",
  fontSize: 14,
  fontWeight: 600,
  color: "var(--fg2)",
  background: "transparent",
  border: 0,
  borderRadius: 999,
  padding: "7px 12px",
  cursor: "pointer",
};

/**
 * One topic in the feed, laid out like a Reddit post: a vote column on the
 * hard truth, the category and when, the question, the hard truth as a quote,
 * the sides as a poll, then an action bar. Clicking anywhere opens the topic.
 */
function TopicPost({ t }: { t: TopicListItem }) {
  const href = topicHref(t.slug);
  const act = activity(t);
  return (
    <article className="sw-card sw-post sw-rpost sw-stretch-card" aria-labelledby={`post-${t.slug}`}>
      <div className="sw-rpost-vote">
        <FeedVote t={t} />
      </div>
      <div style={{ minWidth: 0 }}>
        <p style={{ margin: 0, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 8px", fontSize: 13, color: "var(--fg3)" }}>
          <PaintingDot t={t} size={22} />
          <Link href={categoryHref(t.category)} style={{ fontWeight: 700, color: "var(--fg)" }}>
            {t.category}
          </Link>
          <span aria-hidden="true">•</span>
          <span suppressHydrationWarning style={act.fresh ? { color: "var(--accent-text)", fontWeight: 600 } : undefined}>
            {act.text}
          </span>
          {t.followers > 0 && <span className="sw-hide-phone">{`• ${fmt(t.followers)} following`}</span>}
        </p>
        <h3 id={`post-${t.slug}`} style={{ margin: "6px 0 0", fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: "clamp(24px,2vw,28px)", lineHeight: 1.08, letterSpacing: "-.01em" }}>
          <Link href={href} className="sw-post-title sw-stretch" style={{ color: "var(--fg)" }}>
            {t.title}
          </Link>
        </h3>

        <blockquote className="sw-rpost-truth">
          <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".12em", textTransform: "uppercase", color: "var(--fg3)" }}>{t.status === "draft" ? "Draft hard truth" : "Hard truth"}</span>
            <TruthBadge status={t.status} style={{ fontSize: 10, padding: "2px 7px" }} />
            <span style={{ fontSize: 12, color: "var(--fg3)" }} title={TRUTH_STATUS[t.status].explain}>
              {t.status === "draft" ? `${fmt(t.people)}/${MIN_ANSWERS} people to measure` : `${t.agreePct}% back it`}
            </span>
          </span>
          <span className="sw-clamp-3" style={{ fontSize: 16, lineHeight: 1.45, color: "var(--fg)" }}>
            {t.hardTruth}
          </span>
        </blockquote>

        <TopAnswer t={t} />

        <div className="sw-rpost-actions">
          <span className="sw-rpost-vote-row">
            <FeedVote t={t} row />
          </span>
          <Link href={`${href}#answers-title`} className="sw-post-action" style={actionPill} aria-label={`${fmt(t.answers)} answers on “${t.title}”`}>
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
            </svg>
            {fmt(t.answers)}
            <span className="sw-hide-phone">{t.answers === 1 ? " answer" : " answers"}</span>
          </Link>
          <PostShare t={t} style={actionPill} />
          <FollowTopicButton slug={t.slug} title={t.title} compact />
          <Link href={`/share?t=${t.slug}`} className="hv-accent-bg" style={{ ...actionPill, marginLeft: "auto", color: "var(--on-accent)", background: "var(--accent)", padding: "7px 16px" }}>
            Answer
          </Link>
        </div>
      </div>
    </article>
  );
}
