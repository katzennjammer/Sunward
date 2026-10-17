import type { TopicListItem } from "@/data/topics/list";

/**
 * A topic's small round icon (like a community icon): a little line-drawn sun,
 * not the topic's painting (the paintings read as real people posting).
 */
export function PaintingDot({ size = 36 }: { t?: Pick<TopicListItem, "img" | "pos">; size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ flex: "none", display: "inline-grid", placeItems: "center", width: size, height: size, borderRadius: "50%", border: "1.5px solid rgb(var(--fg-rgb) / .35)", color: "var(--fg)" }}
    >
      <svg width={size * 0.66} height={size * 0.66} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
      </svg>
    </span>
  );
}
