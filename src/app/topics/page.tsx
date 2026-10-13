import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { TopicListRow } from "@/components/TopicListRow";
import { categoryId } from "@/data/content";
import { getTopicList } from "@/lib/data";
import { eyebrow, sectionH2, tilde } from "@/lib/styles";

export const metadata: Metadata = { title: "All topics · Sunward" };

/** Every topic, grouped by category. */
export default async function TopicsPage() {
  const topics = await getTopicList();
  const categories = [...new Set(topics.map((t) => t.category))];
  let n = 0;
  return (
    <PageShell>
      <SiteHeader navBase="/" shareHref="/share" />
      <section aria-labelledby="topics-title" style={{ padding: "64px 0 100px" }}>
        <p style={{ ...eyebrow, margin: "0 0 16px" }}>{`${topics.length} ${topics.length === 1 ? "topic" : "topics"}`}</p>
        <h1 id="topics-title" style={sectionH2}>
          All topics <span style={tilde}>~</span>
        </h1>
        <p style={{ margin: "20px 0 0", maxWidth: 640, fontSize: 19, color: "var(--fg2)" }}>
          Every question people are answering, with its hard truth. Agreement is shown once a topic has enough answers to measure it.
        </p>
        {categories.map((c) => (
          <section key={c} aria-labelledby={categoryId(c)} style={{ marginTop: 56, scrollMarginTop: 20 }}>
            <h2 id={categoryId(c)} style={{ ...eyebrow, margin: "0 0 8px", scrollMarginTop: 20 }}>
              {c}
            </h2>
            <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {topics
                .filter((t) => t.category === c)
                .map((t) => (
                  <TopicListRow key={t.slug} topic={t} index={n++} />
                ))}
            </ol>
          </section>
        ))}
      </section>
      <CompactFooter />
    </PageShell>
  );
}
