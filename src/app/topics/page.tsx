import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { TopicListRow } from "@/components/TopicListRow";
import { TestDataBadge } from "@/components/explore/panels";
import { getTopicList } from "@/data/topics/summary";
import { eyebrow, sectionH2, tilde } from "@/lib/styles";

export const metadata: Metadata = { title: "All topics · Sunward" };

/** Every topic, grouped by category. */
export default function TopicsPage() {
  const topics = Object.values(getTopicList());
  const categories = [...new Set(topics.map((t) => t.category))];
  let n = 0;
  return (
    <PageShell>
      <SiteHeader navBase="/" signIn="link" shareHref="/share" />
      <section aria-labelledby="topics-title" style={{ padding: "64px 0 100px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px 16px", marginBottom: 16 }}>
          <p style={{ ...eyebrow, margin: 0 }}>{topics.length} topics</p>
          <TestDataBadge />
        </div>
        <h1 id="topics-title" style={sectionH2}>
          All topics <span style={tilde}>~</span>
        </h1>
        <p style={{ margin: "20px 0 0", maxWidth: 640, fontSize: 19, color: "var(--fg2)" }}>
          Every question people are answering, with its hard truth and how many agree. Numbers are from generated test
          answers until real answers arrive.
        </p>
        {categories.map((c) => (
          <section key={c} aria-labelledby={`cat-${c}`} style={{ marginTop: 56 }}>
            <h2 id={`cat-${c}`} style={{ ...eyebrow, margin: "0 0 8px" }}>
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
