import { Drawing } from "@/components/art/Drawing";
import { Pen } from "@/components/art/pen";
import type { SideSummary } from "./side-summaries";

/** Three speech bubbles talking over each other: many voices, one summary. */
const voices = (() => {
  const p = new Pen();
  p.bubble(4, 6, [36, 24], 18);
  p.bubble(46, 26, [30, 20], 30, { squiggle: true });
  p.bubble(14, 50, [40], 50);
  return p;
})();

/**
 * "In short" near the top of a topic page: one AI paragraph on what every side
 * says, written from the answers and checked by an editor before it shows.
 * Until there is one (or while the AI isn't connected), it says one is coming.
 */
export function InShort({ summary }: { summary: SideSummary | null }) {
  const n = summary?.answers_used ?? 0;
  return (
    <section aria-labelledby="in-short-title" className={`sw-inshort${summary ? "" : " is-soon"}`}>
      <span className="sw-inshort-art" aria-hidden="true">
        <Drawing pen={voices} width={100} height={84} />
      </span>
      <div style={{ minWidth: 0 }}>
        <h2 id="in-short-title" className="sw-inshort-label">
          {summary ? `✦ In short · AI summary of ${n} ${n === 1 ? "answer" : "answers"}` : "✦ In short · coming soon"}
        </h2>
        {summary ? (
          <>
            <p className="sw-inshort-text">{summary.summary}</p>
            <p className="sw-inshort-note">Written by AI from people&apos;s answers and checked by an editor. Every side is below, in their own words.</p>
          </>
        ) : (
          <p className="sw-inshort-text">A short AI summary of what every side says will show here, checked by our editors first.</p>
        )}
      </div>
    </section>
  );
}
