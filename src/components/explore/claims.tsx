import type { CSSProperties } from "react";
import { CLAIM_LABELS, TRUTH_STATUS, type ClaimKind, type TopicSource, type TruthStatus } from "@/data/topics/types";

/** Badge colours per claim label, as drawn on the 3D faces (black and white, like the rest of the site). */
export const CLAIM_COLORS: Record<ClaimKind, { bg: string; fg: string }> = {
  "hard-truth": { bg: "#17231c", fg: "#f6f1e6" },
  popular: { bg: "#f6f1e6", fg: "#17231c" },
  disputed: { bg: "#cfc9bc", fg: "#17231c" },
};

/**
 * Page (HTML) badges, told apart by line, not colour: solid ink for backed by
 * evidence, an outline for popular belief, a hatched outline for disputed.
 */
const CLAIM_CSS: Record<ClaimKind, CSSProperties> = {
  "hard-truth": { color: "var(--badge-paper)", background: "var(--badge-ink)", border: "1.5px solid var(--badge-ink)" },
  popular: { color: "var(--badge-ink)", background: "transparent", border: "1.5px solid var(--badge-ink)" },
  disputed: {
    color: "var(--badge-ink)",
    background: "repeating-linear-gradient(135deg, color-mix(in srgb, var(--badge-ink) 18%, transparent) 0 2px, transparent 2px 6px)",
    border: "1.5px solid var(--badge-ink)",
  },
};

export function ClaimBadge({ kind, style }: { kind: ClaimKind; style?: CSSProperties }) {
  const c = CLAIM_CSS[kind];
  return (
    <span
      title={CLAIM_LABELS[kind].explain}
      style={{
        display: "inline-block",
        fontSize: 13,
        fontWeight: 700,
        letterSpacing: ".12em",
        textTransform: "uppercase",
        lineHeight: 1.2,
        whiteSpace: "nowrap",
        ...c,
        borderRadius: 999,
        padding: "4px 10px",
        ...style,
      }}
    >
      {CLAIM_LABELS[kind].label}
    </span>
  );
}

/** Small legend explaining the three claim labels. */
export function ClaimLegend() {
  return (
    <dl style={{ margin: 0, display: "grid", gap: 12 }}>
      {(Object.keys(CLAIM_LABELS) as ClaimKind[]).map((k) => (
        <div key={k} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 12px" }}>
          <dt>
            <ClaimBadge kind={k} />
          </dt>
          <dd style={{ margin: 0, fontSize: 16, color: "var(--fg2)", minWidth: 0 }}>{CLAIM_LABELS[k].explain}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A topic's standing with people: Hard truth, Popular belief, Disputed, or Draft (too few people yet). */
export function TruthBadge({ status, style }: { status: TruthStatus; style?: CSSProperties }) {
  const c = status === "hard_truth" ? CLAIM_CSS["hard-truth"] : status === "popular" ? CLAIM_CSS.popular : status === "disputed" ? CLAIM_CSS.disputed : null;
  return (
    <span
      title={TRUTH_STATUS[status].explain}
      style={{
        display: "inline-block",
        fontSize: 13,
        fontWeight: 700,
        letterSpacing: ".12em",
        textTransform: "uppercase",
        lineHeight: 1.2,
        whiteSpace: "nowrap",
        color: "currentColor",
        background: "transparent",
        border: "1px dashed currentColor",
        ...c,
        borderRadius: 999,
        padding: "4px 10px",
        opacity: c ? 1 : 0.8,
        ...style,
      }}
    >
      {TRUTH_STATUS[status].label}
    </span>
  );
}

/**
 * Why a side (or the hard truth) has its label, and the evidence linked for
 * it. When no source is linked yet, it says so instead of implying there is one.
 */
export function Evidence({ kind, note, sources = [], compact = false, inverted = false }: { kind: ClaimKind; note: string; sources?: TopicSource[]; compact?: boolean; inverted?: boolean }) {
  const muted = inverted ? "var(--inv-muted)" : "var(--fg3)";
  const text = inverted ? "var(--inv-fg)" : "var(--fg2)";
  const title = kind === "hard-truth" ? "The evidence" : kind === "disputed" ? "Why it's disputed" : "Why it's a popular belief";
  return (
    <div style={{ marginTop: compact ? 6 : 10, fontSize: compact ? 14 : 15, lineHeight: 1.45 }}>
      {!compact && <p style={{ margin: "0 0 4px", fontSize: 12, fontWeight: 700, letterSpacing: ".12em", textTransform: "uppercase", color: muted }}>{title}</p>}
      {note && <p style={{ margin: 0, color: text }}>{note}</p>}
      {sources.length > 0 ? (
        <ul style={{ listStyle: "none", margin: "6px 0 0", padding: 0, display: "grid", gap: 4 }}>
          {sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" style={{ color: inverted ? "var(--inv-accent)" : "var(--accent-text)", textDecoration: "underline", textUnderlineOffset: 3 }}>
                {s.title}
              </a>
              <span aria-hidden="true" style={{ color: muted }}>
                {" "}
                ↗
              </span>
            </li>
          ))}
        </ul>
      ) : (
        kind === "hard-truth" && <p style={{ margin: "4px 0 0", fontSize: 13, color: muted, fontStyle: "italic" }}>Sources not linked yet: this is the editors&apos; reading of the research for now.</p>
      )}
    </div>
  );
}
