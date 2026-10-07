import type { CSSProperties } from "react";

/**
 * Font stacks (loaded by the Google Fonts link in app/layout.tsx). Headings use
 * Instrument Serif, which globals.css sets in italic wherever it's used.
 */
export const SERIF = "var(--font-serif), serif";
/** Header logo and main navigation (same face as SERIF). */
export const HEADER_SERIF = SERIF;

/** Small label used above most headings ("// Right now" style, light and quiet). */
export const eyebrow: CSSProperties = {
  fontSize: 14,
  fontWeight: 500,
  letterSpacing: ".04em",
  color: "var(--fg3)",
};

/** Large italic serif section heading (Home sections). */
export const sectionH2: CSSProperties = {
  margin: 0,
  fontFamily: SERIF,
  fontWeight: 400,
  fontSize: "clamp(46px,5.6vw,84px)",
  lineHeight: 0.95,
  letterSpacing: "-.035em",
  color: "var(--fg)",
};

/** The italic "~" that follows many headings. */
export const tilde: CSSProperties = { fontStyle: "italic", fontWeight: 400 };

export const borderTop18 = "1px solid rgb(var(--fg-rgb) / .18)";

/** Default text width wrapper used by every page. */
export const container: CSSProperties = {
  maxWidth: 1320,
  margin: "0 auto",
  padding: "0 clamp(20px,4vw,56px)",
};

export const markStyle = (pad: number, radius: number, bold = false): CSSProperties => ({
  background: "var(--accent)",
  color: "var(--on-accent)",
  padding: `0 ${pad}px`,
  borderRadius: radius,
  ...(bold ? { fontWeight: 700 } : null),
});
