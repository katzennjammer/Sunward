"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { CreateTopicDialog, CreateTopicLink, useCreatedTopics } from "@/components/CreateTopic";
import { TOPICS, EXAMPLE_TOPIC_SLUGS, topicHref, type TopicSummary } from "@/data/content";
import { eyebrow } from "@/lib/styles";

const examples = EXAMPLE_TOPIC_SLUGS.map((s) => TOPICS.find((t) => t.slug === s)!);

function matchTopics(query: string): TopicSummary[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const words = q.split(/\s+/).filter((w) => w.length > 1);
  return TOPICS.filter((t) => words.every((w) => t.title.toLowerCase().includes(w))).slice(0, 6);
}

/** Search form with live topic suggestions, plus the "Try:" chips. `stats` holds each topic's "1,000 answers · 75% agree" line. */
export function HeroSearch({ stats }: { stats: Record<string, string> }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [focus, setFocus] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const created = useCreatedTopics();
  const formRef = useRef<HTMLFormElement>(null);
  const trimmed = q.trim();
  const matches = matchTopics(q);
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
        style={{ position: "relative", marginTop: 36, maxWidth: 680 }}
      >
        <label htmlFor="q" style={{ ...eyebrow, display: "block", marginBottom: 10 }}>
          Search a topic
        </label>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            background: "var(--field-bg)",
            border: "1px solid rgb(var(--fg-rgb) / .14)",
            borderRadius: 999,
            padding: "8px 8px 8px 28px",
            boxShadow: "0 20px 60px rgba(0,0,0,.25)",
          }}
        >
          <input
            id="q"
            type="search"
            autoComplete="off"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="What do you want to understand?"
            style={{
              flex: 1,
              minWidth: 0,
              border: 0,
              outline: "none",
              background: "transparent",
              font: "inherit",
              fontSize: 22,
              color: "var(--field-fg)",
              padding: "14px 0",
            }}
          />
          <button
            type="submit"
            className="hv-accent-bg"
            style={{
              flex: "none",
              font: "inherit",
              fontSize: 19,
              fontWeight: 700,
              color: "var(--on-accent)",
              background: "var(--accent)",
              border: 0,
              borderRadius: 999,
              padding: "16px 28px",
              cursor: "pointer",
            }}
          >
            Search →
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
              background: "var(--field-bg)",
              border: "1px solid rgb(var(--fg-rgb) / .14)",
              borderRadius: 24,
              boxShadow: "0 20px 60px rgba(0,0,0,.35)",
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
                  <span style={{ color: "#5d6156", fontSize: 16 }}>{stats[m.slug]}</span>
                </Link>
              </li>
            ))}
            {noMatch && (
              <li style={{ padding: "14px 20px", color: "#3d4138", fontSize: 18 }}>
                No topic yet.{" "}
                <Link href="/share" style={{ color: "#b23d12", fontWeight: 700 }}>
                  Start it with your viewpoint →
                </Link>
              </li>
            )}
            <li>
              <Link
                href={`/search?q=${encodeURIComponent(trimmed)}`}
                onMouseDown={() => router.push(`/search?q=${encodeURIComponent(trimmed)}`)}
                className="hv-suggest"
                style={{ display: "block", padding: "12px 20px", borderRadius: 16, color: "#b23d12", fontSize: 17, fontWeight: 700 }}
              >
                {`See all results for “${trimmed}” →`}
              </Link>
            </li>
            <li style={{ padding: "12px 20px 10px", borderTop: "1px solid rgba(23,35,28,.12)" }}>
              <CreateTopicLink tone="light" onOpen={() => setCreateOpen(true)} />
            </li>
          </ul>
        )}
      </form>
      {createOpen && <CreateTopicDialog query={q} created={created} onClose={() => setCreateOpen(false)} />}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginTop: 18 }}>
        <span style={{ fontSize: 17, color: "var(--fg3)" }}>Try:</span>
        {examples.map((e) => (
          <Link
            key={e.slug}
            href={topicHref(e.slug)}
            className="hv-outline"
            style={{
              fontSize: 17,
              color: "var(--fg)",
              border: "1px solid rgb(var(--fg-rgb) / .35)",
              borderRadius: 999,
              padding: "7px 16px",
            }}
          >
            {e.title}
          </Link>
        ))}
      </div>
    </>
  );
}
