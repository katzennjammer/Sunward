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
export function TopicFeed({ topics, forYou, initialTab, initialCat }: { topics: TopicListItem[]; forYou?: ReactNode; initialTab?: FeedTab; initialCat?: string | null }) {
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

  return (
    <div>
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
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--fg3)" }}>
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
      <h3 id={`post-${t.slug}`} style={{ margin: "8px 0 0", fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: "clamp(24px,2vw,28px)", lineHeight: 1.05, letterSpacing: "-.01em" }}>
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
