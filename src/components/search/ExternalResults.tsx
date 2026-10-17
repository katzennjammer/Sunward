import {
  isHealthQuery,
  pubmed,
  wikipedia,
  type ExternalResult,
} from "@/lib/external";
import { HEADER_SERIF, borderTop18, eyebrow } from "@/lib/styles";
import { Drawing } from "@/components/art/Drawing";
import { sourcesScene } from "@/components/art/scenes";

/**
 * "From elsewhere" on the search page: Wikipedia, plus PubMed reviews for
 * health questions. Rendered on the server inside Suspense, so Sunward's own
 * results show first and these follow.
 */
export async function ExternalResults({
  query,
  health,
}: {
  query: string;
  health: boolean;
}) {
  const withResearch = health || isHealthQuery(query);
  const [wiki, research] = await Promise.all([
    wikipedia(query),
    withResearch ? pubmed(query) : Promise.resolve([]),
  ]);
  const results = [...wiki, ...research];
  if (!results.length) return null;

  return (
    <section
      aria-labelledby="elsewhere-title"
      style={{ marginTop: 56, paddingTop: 36, borderTop: borderTop18 }}
    >
      <div className="sw-ix-head">
        <div style={{ minWidth: 0 }}>
          <p style={{ ...eyebrow, margin: "0 0 10px" }}>From elsewhere</p>
          <h2
            id="elsewhere-title"
            style={{
              margin: 0,
              fontFamily: HEADER_SERIF,
              fontWeight: 400,
              fontSize: "clamp(32px,3.4vw,46px)",
              lineHeight: 1,
            }}
          >
            What other sources say
          </h2>
          <p
            style={{
              margin: "12px 0 0",
              maxWidth: 680,
              fontSize: 16,
              color: "var(--fg3)",
            }}
          >
            These aren&apos;t Sunward answers and don&apos;t count toward any hard
            truth. They&apos;re from outside sites, so you can read more.
            {withResearch
              ? " Research reviews summarise many studies; they're not medical advice for you."
              : ""}
          </p>
        </div>
        <div className="sw-ix-head-art is-sources">
          <Drawing {...sourcesScene()} />
        </div>
      </div>
      <ul
        style={{
          listStyle: "none",
          margin: "20px 0 0",
          padding: 0,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,320px),1fr))",
          gap: 14,
        }}
      >
        {results.map((r) => (
          <li key={r.url}>
            <ResultCard r={r} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function ResultCard({ r }: { r: ExternalResult }) {
  return (
    <a
      href={r.url}
      target="_blank"
      rel="noopener noreferrer"
      className="sw-card sw-ext"
      style={{
        display: "block",
        height: "100%",
        padding: "18px 20px",
        borderRadius: 12,
        color: "var(--fg)",
      }}
    >
      <span
        style={{
          display: "block",
          fontSize: 13,
          fontWeight: 600,
          color: "var(--fg3)",
        }}
      >
        {r.source} <span aria-hidden="true">↗</span>
        <span className="sr-only"> (opens in a new tab)</span>
      </span>
      <span
        className="sw-post-title"
        style={{
          display: "block",
          marginTop: 4,
          fontSize: 19,
          fontWeight: 600,
          lineHeight: 1.3,
        }}
      >
        {r.title}
      </span>
      <span
        className="sw-clamp-3"
        style={{
          marginTop: 6,
          fontSize: 15,
          lineHeight: 1.5,
          color: "var(--fg2)",
        }}
      >
        {r.text}
      </span>
    </a>
  );
}

/** Placeholder while outside sources load. */
export function ExternalResultsLoading() {
  return (
    <p
      role="status"
      style={{
        marginTop: 56,
        paddingTop: 36,
        borderTop: borderTop18,
        fontSize: 16,
        color: "var(--fg3)",
      }}
    >
      Looking at other sources…
    </p>
  );
}
