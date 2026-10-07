import type { CSSProperties } from "react";

/**
 * A heading whose words blur in one after another (CSS only, see .sw-blur-word
 * in globals.css; off with reduced motion). Screen readers get the plain text.
 */
export function BlurText({
  text,
  as: Tag = "h1",
  id,
  style,
  delay = 0,
}: {
  text: string;
  as?: "h1" | "h2" | "h3" | "p";
  id?: string;
  style?: CSSProperties;
  /** ms before the first word starts. */
  delay?: number;
}) {
  const words = text.split(" ");
  return (
    <Tag id={id} style={{ display: "flex", flexWrap: "wrap", rowGap: "0.1em", ...style }}>
      <span className="sr-only">{text}</span>
      {words.map((w, i) => (
        <span key={i} aria-hidden="true" className="sw-blur-word" style={{ marginRight: "0.24em", animationDelay: `${delay + i * 100}ms` }}>
          {w}
        </span>
      ))}
    </Tag>
  );
}
