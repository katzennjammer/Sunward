"use client";

import type { CSSProperties } from "react";
import { useFollows } from "@/lib/follows";

/**
 * Follow / Following for a topic: followers get a notification when its hard
 * truth changes. Signed-out visitors are asked to sign in first.
 */
export function FollowTopicButton({ slug, title, compact = false, style }: { slug: string; title: string; compact?: boolean; style?: CSSProperties }) {
  const follows = useFollows();
  const on = follows.topics.has(slug);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Following “${title}”. Unfollow` : `Follow “${title}” to hear when its hard truth changes`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        follows.toggleTopic(slug);
      }}
      className={on ? undefined : "liquid-glass"}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 7,
        font: "inherit",
        fontSize: compact ? 14 : 16,
        fontWeight: 600,
        whiteSpace: "nowrap",
        color: on ? "var(--bg)" : "var(--fg)",
        background: on ? "var(--fg)" : undefined,
        border: 0,
        borderRadius: 999,
        padding: compact ? "6px 13px" : "10px 18px",
        cursor: "pointer",
        ...style,
      }}
    >
      <svg width={compact ? 13 : 15} height={compact ? 13 : 15} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        {on ? <path d="M20 6 9 17l-5-5" /> : <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" />}
      </svg>
      {on ? "Following" : "Follow"}
    </button>
  );
}
