import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { TopicBrowser } from "@/components/TopicBrowser";
import { categoryHref, topicCategories } from "@/data/content";
import { getTopicListWithPeople } from "@/lib/data";
import { HEADER_SERIF, eyebrow, sectionH2, tilde } from "@/lib/styles";

export const metadata: Metadata = { title: "All topics · Sunward" };

/** Every topic, with filters, and the categories to browse. */
export default async function TopicsPage() {
  const topics = await getTopicListWithPeople();
  const categories = topicCategories(topics);
  return (
    <PageShell wide>
      <SiteHeader navBase="/" shareHref="/share" />
      <section aria-labelledby="topics-title" style={{ padding: "64px 0 100px" }}>
        <h1 id="topics-title" style={sectionH2}>
          All topics <span style={tilde}>~</span>
        </h1>
        <p style={{ margin: "20px 0 0", maxWidth: 640, fontSize: 19, color: "var(--fg2)" }}>
          Every question people are answering, with its hard truth and where it stands.
        </p>

        <h2 style={{ ...eyebrow, margin: "40px 0 12px" }}>Browse by category</h2>
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(min(100%,200px),1fr))", gap: 12 }}>
          {categories.map((c) => (
            <li key={c.name}>
              <Link href={categoryHref(c.name)} className="sw-card" style={{ display: "block", borderRadius: 12, padding: "16px 18px", color: "var(--fg)" }}>
                <span style={{ display: "block", fontFamily: HEADER_SERIF, fontSize: 26, lineHeight: 1.1 }}>{c.name}</span>
                <span style={{ fontSize: 14, color: "var(--fg3)" }}>{`${c.count} ${c.count === 1 ? "topic" : "topics"} →`}</span>
              </Link>
            </li>
          ))}
        </ul>

        <div style={{ marginTop: 48 }}>
          <TopicBrowser topics={topics} />
        </div>
      </section>
      <CompactFooter />
    </PageShell>
  );
}
