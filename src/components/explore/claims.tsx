import type { CSSProperties } from "react";
import { CLAIM_LABELS, type ClaimKind } from "@/data/fitness";

/** Badge colours per claim label (also used on the 3D faces). */
export const CLAIM_COLORS: Record<ClaimKind, { bg: string; fg: string }> = {
  "hard-truth": { bg: "#e0392b", fg: "#fff6ef" },
  popular: { bg: "#f3eee2", fg: "#17231c" },
  disputed: { bg: "#f2b134", fg: "#17231c" },
};

export function ClaimBadge({ kind, style }: { kind: ClaimKind; style?: CSSProperties }) {
  const c = CLAIM_COLORS[kind];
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
          <dd style={{ margin: 0, fontSize: 16, color: "#e4e1d6", minWidth: 0 }}>{CLAIM_LABELS[k].explain}</dd>
        </div>
      ))}
    </dl>
  );
}
