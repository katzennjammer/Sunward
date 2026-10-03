import Link from "next/link";
import { topicHref, type TopicCardItem } from "@/data/content";
import { SERIF } from "@/lib/styles";

const RADIUS = { oval: "50%", arch: "999px 999px 0 0" } as const;

/** Painting card in the "Popular topics" grid. */
export function TopicCard({ topic, index }: { topic: TopicCardItem; index: number }) {
  return (
    <Link
      data-reveal=""
      href={topicHref(topic.slug)}
      className="hv-color"
      style={{ display: "block", color: "var(--fg)" }}
    >
      <div style={{ aspectRatio: "3/4", borderRadius: RADIUS[topic.shape], overflow: "hidden", background: "var(--surface)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- plain <img> keeps the design's exact sizing/hover */}
        <img
          src={topic.img}
          alt={topic.alt}
          className="hv-zoom-6"
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: topic.pos,
            display: "block",
            transition: "transform 1.2s ease",
          }}
        />
      </div>
      <div style={{ display: "flex", gap: 16, marginTop: 22 }}>
        <span style={{ fontFamily: SERIF, fontSize: 28, lineHeight: 1.1, color: "var(--accent-text)" }}>
          {String(index + 1).padStart(2, "0")}
        </span>
        <div>
          <div style={{ fontSize: 23, lineHeight: 1.3 }}>{topic.title}</div>
          <div style={{ marginTop: 6, fontSize: 17, color: "var(--fg3)" }}>{`${topic.viewpoints} viewpoints`}</div>
        </div>
      </div>
    </Link>
  );
}

/** Text link in the "Popular questions right now" row. */
export function TopicRow({ slug, title }: { slug: string; title: string }) {
  return (
    <Link
      data-reveal=""
      href={topicHref(slug)}
      className="hv-color"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 10,
        padding: "26px 0",
        borderTop: "1px solid rgb(var(--fg-rgb) / .25)",
        color: "var(--fg)",
      }}
    >
      <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: ".16em", color: "var(--fg3)" }}>TOPIC</span>
      <span style={{ display: "flex", justifyContent: "space-between", gap: 16, fontSize: 26, lineHeight: 1.25 }}>
        {`${title} `}
        <span aria-hidden="true" style={{ color: "var(--accent-text)" }}>
          →
        </span>
      </span>
    </Link>
  );
}
