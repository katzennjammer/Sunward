import type { CSSProperties } from "react";

export type MarkedPart = { t: string; hl: boolean };

/** Split "text with a [keyword] inside" into plain and highlighted parts. */
export function splitMarked(text: string): MarkedPart[] {
  return text
    .split(/(\[[^\]]+\])/)
    .filter(Boolean)
    .map((t) => (t[0] === "[" ? { t: t.slice(1, -1), hl: true } : { t, hl: false }));
}

/** Render marked text, wrapping highlighted parts in <mark>. */
export function Marked({ text, markStyle }: { text: string; markStyle: CSSProperties }) {
  return (
    <>
      {splitMarked(text).map((p, i) =>
        p.hl ? (
          <mark key={i} style={markStyle}>
            {p.t}
          </mark>
        ) : (
          p.t
        ),
      )}
    </>
  );
}
