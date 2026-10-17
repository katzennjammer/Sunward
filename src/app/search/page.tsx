import type { Metadata } from "next";
import Form from "next/form";
import { Suspense } from "react";
import { CreateTopicPrompt } from "@/components/CreateTopic";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { RecordSearch } from "@/components/RecordSearch";
import { ExternalResults, ExternalResultsLoading } from "@/components/search/ExternalResults";
import { TopicListRow } from "@/components/TopicListRow";
import { WebOverviewButton } from "@/components/web/WebOverviewButton";
import { webSearchConfigured } from "@/lib/ai-web";
import { searchTopics } from "@/data/topics/search";
import { getTopicStats, getTopics } from "@/lib/data";
import { toListItem } from "@/data/topics/list";
import { eyebrow, sectionH2, tilde } from "@/lib/styles";
import { Drawing } from "@/components/art/Drawing";
import { lookScene } from "@/components/art/scenes";

export const metadata: Metadata = { title: "Search · Sunward", robots: { index: false } };

/** Search results: matching topics, "Ask it as a question", and what outside sources say. */
export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const params = await searchParams;
  const raw = params.q;
  const q = (Array.isArray(raw) ? raw[0] : raw ?? "").trim().slice(0, 200);
  // ?ai=1: came from the search box's "Get an AI overview" row, so start it straight away.
  const autoAi = params.ai === "1";
  const [topics, stats] = q ? await Promise.all([getTopics(), getTopicStats()]) : [[], {}];
  const bySlug = new Map(topics.map((t) => [t.slug, t]));
  const hits = q ? searchTopics(topics, q) : [];

  return (
    <PageShell>
      <SiteHeader navBase="/" shareHref="/share" search={false} />
      {q && <RecordSearch query={q} topicSlug={hits[0]?.slug ?? null} />}
      <section aria-labelledby="search-title" style={{ padding: "64px 0 100px" }}>
        <div className="sw-ix-head">
          <div style={{ minWidth: 0 }}>
            <p style={{ ...eyebrow, margin: "0 0 16px" }}>Search</p>
            <h1 id="search-title" style={{ ...sectionH2, overflowWrap: "anywhere" }}>
              {q ? `Results for “${q}”` : "Search topics"} <span style={tilde}>~</span>
            </h1>

            <Form action="/search" role="search" style={{ marginTop: 28, maxWidth: 680 }}>
              <label htmlFor="sq" style={{ ...eyebrow, display: "block", marginBottom: 10 }}>
                Search again
              </label>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  background: "var(--field-bg)",
                  border: "1px solid rgb(var(--fg-rgb) / .14)",
                  borderRadius: 999,
                  padding: "6px 6px 6px 24px",
                }}
              >
                <input
                  id="sq"
                  name="q"
                  type="search"
                  defaultValue={q}
                  placeholder="What do you want to understand?"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    border: 0,
                    outline: "none",
                    background: "transparent",
                    font: "inherit",
                    fontSize: 20,
                    color: "var(--field-fg)",
                    padding: "12px 0",
                  }}
                />
                <button
                  type="submit"
                  className="hv-accent-bg"
                  style={{
                    flex: "none",
                    font: "inherit",
                    fontSize: 18,
                    fontWeight: 700,
                    color: "var(--on-accent)",
                    background: "var(--accent)",
                    border: 0,
                    borderRadius: 999,
                    padding: "14px 24px",
                    cursor: "pointer",
                  }}
                >
                  Search →
                </button>
              </div>
            </Form>

            <p style={{ margin: "28px 0 0", fontSize: 18, color: "var(--fg2)" }}>
              {q
                ? hits.length
                  ? `${hits.length} ${hits.length === 1 ? "topic matches" : "topics match"}.`
                  : "No topic matches yet."
                : "Type a question or a few words."}
              {q && (
                <>
                  {" "}
                  <a href="#elsewhere-title" style={{ fontSize: 16, fontWeight: 600 }}>
                    What other sources say ↓
                  </a>
                </>
              )}
            </p>
            <p style={{ margin: "8px 0 0" }}>
              <CreateTopicPrompt query={q} tone="dark" />
            </p>
          </div>
          <div className="sw-ix-head-art is-look">
            <Drawing {...lookScene()} animate />
          </div>
        </div>
        {q && <WebOverviewButton key={`ai-${q}`} query={q} ready={webSearchConfigured} autoStart={autoAi} />}

        {hits.length > 0 && (
          <ol style={{ listStyle: "none", margin: "28px 0 0", padding: 0 }}>
            {hits.map((h, i) => {
              const t = bySlug.get(h.slug)!;
              return (
                <TopicListRow
                  key={h.slug}
                  topic={toListItem(t, stats[h.slug])}
                  index={i}
                  match={h.group !== null ? { group: h.group, name: t.groups[h.group].name } : undefined}
                />
              );
            })}
          </ol>
        )}

        {q && (
          <Suspense key={q} fallback={<ExternalResultsLoading />}>
            <ExternalResults query={q} health={!!(hits[0] && bySlug.get(hits[0].slug)?.health)} />
          </Suspense>
        )}
      </section>
      <CompactFooter />
    </PageShell>
  );
}
