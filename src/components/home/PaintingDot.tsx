import type { TopicListItem } from "@/data/topics/list";

/**
 * A topic's small round icon (like a community icon). A sun, not the topic's
 * painting: the paintings are mostly portraits and read as real people posting.
 */
export function PaintingDot({ size = 36 }: { t?: Pick<TopicListItem, "img" | "pos">; size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ flex: "none", display: "inline-grid", placeItems: "center", width: size, height: size, borderRadius: "50%", background: "rgb(var(--accent-rgb) / .16)", color: "var(--accent)", fontSize: size * 0.5 }}
    >
      ☀
    </span>
  );
}
