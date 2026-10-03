import Link from "next/link";
import { ClaimBadge } from "@/components/explore/claims";
import { topicHref } from "@/data/content";
import { topicStatLine, type TopicListItem } from "@/data/topics/summary";
import { HEADER_SERIF } from "@/lib/styles";

/** One topic in a list (All topics page, search results). */
export function TopicListRow({
  topic,
  index,
  match,
}: {
  topic: TopicListItem;
  index: number;
  /** A group that matched the search, shown as a deep link. */
  match?: { group: number; name: string };
}) {
  return (
    <li style={{ borderTop: "1px solid rgb(var(--fg-rgb) / .22)", padding: "24px 0" }}>
      <div style={{ display: "grid", gridTemplateColumns: "auto minmax(0,1fr)", gap: "6px 18px" }}>
        <span style={{ fontFamily: HEADER_SERIF, fontSize: 28, lineHeight: 1.1, color: "var(--accent-text)" }}>
          {String(index + 1).padStart(2, "0")}
        </span>
        <div style={{ minWidth: 0 }}>
          <Link href={topicHref(topic.slug)} className="hv-color" style={{ fontSize: 26, lineHeight: 1.25, color: "var(--fg)" }}>
            {topic.title}
          </Link>
          <p style={{ margin: "8px 0 0", fontSize: 18, color: "var(--fg2)", textWrap: "pretty" }}>
            <ClaimBadge kind={topic.claim} style={{ fontSize: 11, padding: "3px 8px", marginRight: 10, verticalAlign: 2 }} />
            {topic.hardTruth}
          </p>
          <p style={{ margin: "8px 0 0", fontSize: 16, color: "var(--fg3)" }}>
            {topic.category} · {topicStatLine(topic)} · {topic.groups} groups
          </p>
          {match && (
            <Link
              href={`${topicHref(topic.slug)}?group=${match.group}#sides-title`}
              style={{ display: "inline-block", marginTop: 10, fontSize: 16, fontWeight: 700 }}
            >
              {`Matches the group “${match.name}” →`}
            </Link>
          )}
        </div>
      </div>
    </li>
  );
}
