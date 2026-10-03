import type { Metadata } from "next";
import Form from "next/form";
import { CreateTopicPrompt } from "@/components/CreateTopic";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { TopicListRow } from "@/components/TopicListRow";
import { TOPIC_DATA } from "@/data/topics";
import { searchTopics } from "@/data/topics/search";
import { getTopicList } from "@/data/topics/summary";
import { eyebrow, sectionH2, tilde } from "@/lib/styles";

export const metadata: Metadata = { title: "Search · Sunward", robots: { index: false } };

/** Search results: matching topics, plus "Create your own topic". */
export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw ?? "").trim().slice(0, 200);
  const list = getTopicList();
  const hits = q ? searchTopics(q) : [];

  return (
    <PageShell>
      <SiteHeader navBase="/" signIn="link" shareHref="/share" search={false} />
      <section aria-labelledby="search-title" style={{ padding: "64px 0 100px" }}>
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
        </p>
        <p style={{ margin: "8px 0 0" }}>
          <CreateTopicPrompt query={q} tone="dark" />
        </p>

        {hits.length > 0 && (
          <ol style={{ listStyle: "none", margin: "28px 0 0", padding: 0 }}>
            {hits.map((h, i) => (
              <TopicListRow
                key={h.slug}
                topic={list[h.slug]}
                index={i}
                match={h.group !== null ? { group: h.group, name: TOPIC_DATA[h.slug].groups[h.group].name } : undefined}
              />
            ))}
          </ol>
        )}
      </section>
      <CompactFooter />
    </PageShell>
  );
}
