"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { CreateTopicDialog, CreateTopicLink } from "@/components/CreateTopic";
import { useTopics } from "@/components/TopicsProvider";
import { EXAMPLE_TOPIC_SLUGS, topicHref, type TopicSummary } from "@/data/content";
import { eyebrow } from "@/lib/styles";
import { ArrowUpRight } from "@/components/icons";
import { AnswerLink } from "@/components/AnswerLink";

function matchTopics(topics: TopicSummary[], query: string): TopicSummary[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const words = q.split(/\s+/).filter((w) => w.length > 1);
  return topics.filter((t) => words.every((w) => t.title.toLowerCase().includes(w))).slice(0, 6);
}

/** Search form with live topic suggestions, plus the "Try:" chips. `stats` holds each topic's "1,000 answers · 75% agree" line. */
export function HeroSearch({ stats, center = false }: { stats: Record<string, string>; center?: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [focus, setFocus] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const topics = useTopics();
  const examples = EXAMPLE_TOPIC_SLUGS.map((s) => topics.find((t) => t.slug === s)).filter((t) => !!t);
  const formRef = useRef<HTMLFormElement>(null);
  const trimmed = q.trim();
  const matches = matchTopics(topics, q);
  const showSuggest = focus && trimmed.length > 0;
  const noMatch = trimmed.length > 0 && matches.length === 0;

  return (
    <>
      <form
        ref={formRef}
        role="search"
        // Keep suggestions open while focus moves inside the form (e.g. tabbing to a suggestion).
        onFocus={() => setFocus(true)}
        onBlur={() =>
          setTimeout(() => {
            if (!formRef.current?.contains(document.activeElement)) setFocus(false);
          }, 150)
        }
        onSubmit={(e) => {
          e.preventDefault();
          if (!trimmed) return;
          router.push(`/search?q=${encodeURIComponent(trimmed)}`);
        }}
        style={{ position: "relative", marginTop: center ? 28 : 32, maxWidth: center ? 640 : 620, width: "100%", marginInline: center ? "auto" : undefined, textAlign: "left" }}
      >
        <label htmlFor="q" className={center ? "sr-only" : undefined} style={{ ...eyebrow, fontSize: 13, display: "block", marginBottom: 10 }}>
          Ask Sunward
        </label>
        <div
          className="sw-card-strong"
          style={{
            display: "flex",
            alignItems: "center",
            borderRadius: 999,
            padding: "6px 6px 6px 24px",
          }}
        >
          <input
            id="q"
            type="search"
            autoComplete="off"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="What do you want to know?"
            style={{
              flex: 1,
              minWidth: 0,
              border: 0,
              outline: "none",
              background: "transparent",
              font: "inherit",
              fontSize: 19,
              color: "var(--fg)",
              padding: "12px 0",
            }}
          />
          <button
            type="submit"
            className="hv-accent-bg"
            style={{
              flex: "none",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              font: "inherit",
              fontSize: 17,
              fontWeight: 600,
              color: "var(--on-accent)",
              background: "var(--accent)",
              border: 0,
              borderRadius: 999,
              padding: "13px 22px",
              cursor: "pointer",
            }}
          >
            Search <ArrowUpRight />
          </button>
        </div>
        {showSuggest && (
          <ul
            aria-label="Matching topics"
            style={{
              position: "absolute",
              zIndex: 5,
              left: 0,
              right: 0,
              top: "calc(100% + 8px)",
              margin: 0,
              padding: 8,
              listStyle: "none",
              background: "var(--glass-panel)",
              border: "1px solid rgb(var(--fg-rgb) / .14)",
              borderRadius: 14,
              boxShadow: "var(--shadow-pop)",
            }}
          >
            {matches.map((m) => (
              <li key={m.slug}>
                <Link
                  href={topicHref(m.slug)}
                  onMouseDown={() => router.push(topicHref(m.slug))}
                  className="hv-suggest"
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 16,
                    padding: "14px 20px",
                    borderRadius: 16,
                    color: "var(--field-fg)",
                    fontSize: 19,
                  }}
                >
                  <span>{m.title}</span>
                  <span style={{ color: "var(--fg3)", fontSize: 16 }}>{stats[m.slug]}</span>
                </Link>
              </li>
            ))}
            {noMatch && (
              <li style={{ padding: "14px 20px", color: "var(--fg2)", fontSize: 18 }}>
                No topic yet. Ask it as a question below and we&apos;ll open it.
              </li>
            )}
            <li>
              <Link
                href={`/search?q=${encodeURIComponent(trimmed)}`}
                onMouseDown={() => router.push(`/search?q=${encodeURIComponent(trimmed)}`)}
                className="hv-suggest"
                style={{ display: "block", padding: "12px 20px", borderRadius: 16, color: "var(--accent-text)", fontSize: 17, fontWeight: 700 }}
              >
                {`See all results for “${trimmed}” →`}
              </Link>
            </li>
            <li style={{ padding: "12px 20px 10px", borderTop: "1px solid rgb(var(--fg-rgb) / .12)" }}>
              <CreateTopicLink tone="dark" onOpen={() => setCreateOpen(true)} />
            </li>
          </ul>
        )}
      </form>
      {createOpen && <CreateTopicDialog query={q} onClose={() => setCreateOpen(false)} />}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: center ? "center" : undefined, gap: 8, marginTop: 16 }}>
        <span style={{ fontSize: 15, color: "var(--fg3)" }}>Try:</span>
        {examples.map((e) => (
          <Link
            key={e.slug}
            href={topicHref(e.slug)}
            className="sw-card"
            style={{
              fontSize: 15,
              color: "var(--fg)",
              borderRadius: 999,
              padding: "6px 14px",
            }}
          >
            {e.title}
          </Link>
        ))}
      </div>
      <p style={{ margin: "14px 0 0", fontSize: 15, color: "var(--fg3)" }}>
        Know something others don&apos;t?{" "}
        <AnswerLink href="/share" style={{ fontWeight: 700 }}>
          Share your idea →
        </AnswerLink>
      </p>
    </>
  );
}
