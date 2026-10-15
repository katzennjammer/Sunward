import { Fragment, type CSSProperties } from "react";
import type { WebOverview } from "@/lib/ai-web";

const box: CSSProperties = { marginTop: 40, padding: "20px 22px", borderRadius: 12 };

/** "[2][3]" markers become small links to those sources. */
function Point({ text, sources }: { text: string; sources: WebOverview["sources"] }) {
  const parts = text.split(/(\[\d+\])/g);
  return (
    <>
      {parts.map((p, i) => {
        const m = p.match(/^\[(\d+)\]$/);
        const src = m ? sources.find((s) => s.n === Number(m[1])) : undefined;
        if (!m) return <Fragment key={i}>{p}</Fragment>;
        if (!src) return null;
        return (
          <a key={i} href={src.url} target="_blank" rel="noopener noreferrer" title={src.title} style={{ fontSize: 12, fontWeight: 700, verticalAlign: "super", marginLeft: 2, textDecoration: "none" }}>
            [{src.n}]
          </a>
        );
      })}
    </>
  );
}

/**
 * The AI overview of what outside sources say, always labelled as AI and never
 * mixed with Sunward answers, with every source listed and linked.
 */
export function WebOverviewView({ overview, health }: { overview: WebOverview; health?: boolean }) {
  const used = overview.sources.filter((s) => overview.points.some((p) => p.includes(`[${s.n}]`)));
  const list = used.length ? used : overview.sources.slice(0, 6);
  return (
    <section aria-labelledby="web-overview-title" className="sw-card" style={box}>
      <p style={{ margin: 0, display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "4px 10px" }}>
        <strong id="web-overview-title" style={{ fontSize: 17 }}>
          <span aria-hidden="true" style={{ color: "var(--accent-text)" }}>
            ✦{" "}
          </span>
          AI overview from the web
        </strong>
        <span style={{ fontSize: 13, color: "var(--fg3)" }}>Written by AI from the sources below. Not Sunward answers: check the sources.</span>
      </p>
      <ul style={{ margin: "12px 0 0", paddingLeft: 20, display: "grid", gap: 8, fontSize: 16, lineHeight: 1.5 }}>
        {overview.points.map((p, i) => (
          <li key={i}>
            <Point text={p} sources={overview.sources} />
          </li>
        ))}
      </ul>
      {health && <p style={{ margin: "12px 0 0", fontSize: 13, color: "var(--fg3)" }}>This isn&apos;t medical advice. Talk to a doctor about your situation.</p>}
      <ol style={{ margin: "14px 0 0", padding: "12px 0 0 20px", borderTop: "1px solid var(--line)", display: "grid", gap: 4, fontSize: 14, color: "var(--fg2)" }}>
        {list.map((s) => (
          <li key={s.n} value={s.n}>
            <a href={s.url} target="_blank" rel="noopener noreferrer" style={{ color: "var(--fg2)", textDecoration: "underline", textUnderlineOffset: 3 }}>
              {s.title}
            </a>
            <span style={{ color: "var(--fg3)" }}>{` · ${(() => {
              try {
                return new URL(s.url).hostname.replace(/^www\./, "");
              } catch {
                return "";
              }
            })()}`}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
