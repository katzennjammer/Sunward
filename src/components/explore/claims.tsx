import type { CSSProperties } from "react";
import { CLAIM_LABELS, TRUTH_STATUS, type ClaimKind, type TruthStatus } from "@/data/topics/types";

/** Badge colours per claim label, as drawn on the 3D faces. */
export const CLAIM_COLORS: Record<ClaimKind, { bg: string; fg: string }> = {
  "hard-truth": { bg: "#e0392b", fg: "#fff6ef" },
  popular: { bg: "#f3eee2", fg: "#17231c" },
  disputed: { bg: "#f2b134", fg: "#17231c" },
};

/** Page (HTML) badge colours; "Popular belief" swaps with the theme so it never blends into the page. */
const CLAIM_CSS: Record<ClaimKind, { bg: string; fg: string }> = {
  ...CLAIM_COLORS,
  popular: { bg: "var(--fg)", fg: "var(--bg)" },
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
        color: c.fg,
        background: c.bg,
        borderRadius: 999,
        padding: "5px 11px",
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
        color: c ? c.fg : "currentColor",
        background: c ? c.bg : "transparent",
        border: c ? 0 : "1px dashed currentColor",
        borderRadius: 999,
        padding: c ? "5px 11px" : "4px 10px",
        opacity: c ? 1 : 0.8,
        ...style,
      }}
    >
      {TRUTH_STATUS[status].label}
    </span>
  );
}
