import type { CSSProperties } from "react";

/** Font stacks (fonts are loaded with next/font in app/layout.tsx). */
export const SERIF = "var(--font-bodoni), serif";
/** Header logo and main navigation. DM Serif Display only ships weight 400. */
export const HEADER_SERIF = "var(--font-dm-serif), serif";

/** Small uppercase label used above most headings. */
export const eyebrow: CSSProperties = {
  fontSize: 15,
  fontWeight: 700,
  letterSpacing: ".16em",
  textTransform: "uppercase",
  color: "#c9cdbf",
};

/** Large orange serif section heading (Home sections). */
export const sectionH2: CSSProperties = {
  margin: 0,
  fontFamily: SERIF,
  fontWeight: 500,
  fontSize: "clamp(46px,5.6vw,84px)",
  lineHeight: 0.98,
  letterSpacing: "-.02em",
  color: "#ff7a4d",
};

/** The italic "~" that follows many headings. */
export const tilde: CSSProperties = { fontStyle: "italic", fontWeight: 400 };

export const borderTop18 = "1px solid rgba(243,238,226,.18)";

/** Default text width wrapper used by every page. */
export const container: CSSProperties = {
  maxWidth: 1320,
  margin: "0 auto",
  padding: "0 clamp(20px,4vw,56px)",
};

export const markStyle = (pad: number, radius: number, bold = false): CSSProperties => ({
  background: "#ff7a4d",
  color: "#17231c",
  padding: `0 ${pad}px`,
  borderRadius: radius,
  ...(bold ? { fontWeight: 700 } : null),
});
