"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AnswerLink } from "@/components/AnswerLink";
import { TruthBadge } from "@/components/explore/claims";
import { categoryHref, topicHref } from "@/data/content";
import { sortTopics, timeAgo, type FeedSort, type TopicListItem } from "@/data/topics/list";
import { MIN_ANSWERS, TRUTH_STATUS, type TruthStatus } from "@/data/topics/types";

type Sort = FeedSort | "az";
const SORTS: [Sort, string][] = [
  ["hot", "Most active"],
  ["new", "Newest"],
  ["top", "Most agreed"],
  ["reliable", "Most reliable"],
  ["disputed", "Most disputed"],
  ["az", "A to Z"],
];
const STATUSES: TruthStatus[] = ["hard_truth", "popular", "disputed", "draft"];
const fmt = (n: number) => n.toLocaleString("en-US");

/**
 * Topics as a numbered index (like a book's contents): one quiet line of
 * filters (words, standing, sort), then each question with its hard truth.
 * Categories are browsed from the drawings above it, not from chips here.
 */
export function TopicBrowser({ topics }: { topics: TopicListItem[] }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<TruthStatus | null>(null);
  const [sort, setSort] = useState<Sort>("hot");

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
    const l = topics.filter(
      (t) => (!status || t.status === status) && words.every((w) => `${t.title} ${t.hardTruth} ${t.sideNames.join(" ")} ${t.category}`.toLowerCase().includes(w)),
    );
    return sort === "az" ? [...l].sort((a, b) => a.title.localeCompare(b.title)) : sortTopics(l, sort);
  }, [topics, q, status, sort]);

  return (
    <div>
      <div className="sw-ix-bar">
        <label className="sw-ix-search">
          <span className="sr-only">Filter topics</span>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="6.5" />
            <path d="m16 16 4.5 4.5" />
          </svg>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a question…" />
        </label>
        <div className="sw-ix-tabs" role="group" aria-label="Standing">
          {[null, ...STATUSES].map((st) => (
            <button key={st ?? "any"} type="button" aria-pressed={status === st} title={st ? TRUTH_STATUS[st].explain : undefined} onClick={() => setStatus(st)}>
              {st ? TRUTH_STATUS[st].label : "All"}
            </button>
          ))}
        </div>
        <label className="sw-ix-sort">
          Sort
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            {SORTS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p role="status" className="sw-ix-count">
        {list.length === topics.length ? `${topics.length} ${topics.length === 1 ? "question" : "questions"}` : `${list.length} of ${topics.length} questions`}
      </p>
      {list.length === 0 ? (
        <p style={{ fontSize: 18, color: "var(--fg2)" }}>No questions match. Try fewer words or another filter.</p>
      ) : (
        <ol className="sw-ix-list">
          {list.map((t, i) => (
            <li key={t.slug}>
              <IndexRow t={t} n={i + 1} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function IndexRow({ t, n }: { t: TopicListItem; n: number }) {
  const href = topicHref(t.slug);
  const when = t.lastActivity ? `Last answer ${timeAgo(t.lastActivity)}` : "Waiting for its first answer";
  return (
    <article className="sw-ix-row sw-stretch-card" aria-labelledby={`ix-${t.slug}`}>
      <span className="sw-ix-num" aria-hidden="true">
        {String(n).padStart(2, "0")}
      </span>
      <div style={{ minWidth: 0 }}>
        <p className="sw-ix-meta">
          <Link href={categoryHref(t.category)}>{t.category}</Link>
          <span aria-hidden="true">·</span>
          <span suppressHydrationWarning>{when}</span>
        </p>
        <h3 id={`ix-${t.slug}`} className="sw-ix-title">
          <Link href={href} className="sw-stretch">
            {t.title}
          </Link>
        </h3>
        <p className="sw-ix-truth">
          <span className="sw-clamp-2">{t.hardTruth}</span>
        </p>
        <p className="sw-ix-foot">
          <TruthBadge status={t.status} style={{ fontSize: 10, padding: "2px 7px" }} />
          <span title={TRUTH_STATUS[t.status].explain}>{t.status === "draft" ? `${fmt(t.people)}/${MIN_ANSWERS} people to measure` : `${t.agreePct}% back it`}</span>
          <span className="sw-ix-sides" title={`${t.groups} sides: ${t.sideNames.join(", ")}`}>
            <Sides n={t.groups} />
            {`${t.groups} sides`}
          </span>
          <span>{`${fmt(t.answers)} ${t.answers === 1 ? "answer" : "answers"}`}</span>
          <AnswerLink href={`/share?t=${t.slug}`} className="sw-ix-answer">
            Answer →
          </AnswerLink>
        </p>
      </div>
    </article>
  );
}

/** One tiny drawn person per side (up to six). */
function Sides({ n }: { n: number }) {
  const k = Math.min(n, 6);
  return (
    <svg width={k * 9 + 2} height="14" viewBox={`0 0 ${k * 9 + 2} 14`} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
      {Array.from({ length: k }, (_, i) => {
        const x = 5 + i * 9;
        return <path key={i} d={`M${x + 2.2} 3.2 a2.2 2.2 0 1 0 -4.4 0 a2.2 2.2 0 1 0 4.4 0 M${x - 3} 10 Q${x - 3} 6.6 ${x} 6.6 Q${x + 3} 6.6 ${x + 3} 10 Z M${x - 1.2} 10 V13 M${x + 1.2} 10 V13`} />;
      })}
    </svg>
  );
}
