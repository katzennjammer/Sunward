import type { Contribution } from "@/lib/data";
import { SERIF } from "@/lib/styles";

const fmt = (n: number) => n.toLocaleString("en-US");

/** Badges earned from real activity, with why. */
export function contributionBadges(c: Contribution): { name: string; why: string }[] {
  return [
    c.supports >= 3 && { name: "Hard-truth finder", why: `${fmt(c.supports)} answers back a topic’s hard truth` },
    c.early >= 3 && { name: "Early voice", why: `${fmt(c.early)} answers among the first 50 on their topic` },
    c.agrees_received >= 10 && { name: "Well received", why: `${fmt(c.agrees_received)} people agree with their answers` },
    c.topics >= 5 && { name: "Wide view", why: `Answered ${fmt(c.topics)} different topics` },
  ].filter(Boolean) as { name: string; why: string }[];
}

/**
 * How one person helped find the common truth: answers, topics, agreement
 * from others, answers that back the hard truth, and badges.
 */
export function ContributionStats({ c, you = false }: { c: Contribution; you?: boolean }) {
  const badges = contributionBadges(c);
  const stats: [number, string][] = [
    [c.answers, c.answers === 1 ? "answer" : "answers"],
    [c.topics, c.topics === 1 ? "topic answered" : "topics answered"],
    [c.agrees_received, `${c.agrees_received === 1 ? "person agrees" : "people agree"} with ${you ? "you" : "them"}`],
    [c.supports, c.supports === 1 ? "answer backs the hard truth" : "answers back the hard truth"],
  ];
  return (
    <>
      <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,180px),1fr))", gap: 14, margin: 0 }}>
        {stats.map(([v, l]) => (
          <div key={l} style={{ display: "flex", flexDirection: "column-reverse", gap: 6, padding: "14px 16px", borderRadius: 10, background: "var(--sunk)" }}>
            <dt style={{ fontSize: 15, color: "var(--fg3)" }}>{l}</dt>
            <dd style={{ margin: 0, fontFamily: SERIF, fontSize: 38, lineHeight: 1 }}>{fmt(v)}</dd>
          </div>
        ))}
      </dl>
      {badges.length > 0 && (
        <ul aria-label="Badges" style={{ listStyle: "none", margin: "16px 0 0", padding: 0, display: "flex", flexWrap: "wrap", gap: 10 }}>
          {badges.map((b) => (
            <li key={b.name} style={{ fontSize: 15, padding: "6px 12px", borderRadius: 999, border: "1px solid var(--line)" }}>
              <span aria-hidden="true" style={{ color: "var(--accent-text)" }}>
                ☀{" "}
              </span>
              <strong>{b.name}</strong> <span style={{ color: "var(--fg3)" }}>· {b.why}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
