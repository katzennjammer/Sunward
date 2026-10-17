import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { TopicBrowser } from "@/components/TopicBrowser";
import { Drawing } from "@/components/art/Drawing";
import { categoryScene, indexScene } from "@/components/art/scenes";
import { categoryHref, topicCategories } from "@/data/content";
import { getTopicListWithPeople } from "@/lib/data";
import { eyebrow, sectionH2, tilde } from "@/lib/styles";

export const metadata: Metadata = { title: "All topics · Sunward" };

/** Every topic like a book's contents: the categories as little drawings, then a numbered index with filters. */
export default async function TopicsPage() {
  const topics = await getTopicListWithPeople();
  const categories = topicCategories(topics);
  const answers = topics.reduce((n, t) => n + t.answers, 0);
  const truths = topics.filter((t) => t.status === "hard_truth").length;
  return (
    <PageShell wide>
      <SiteHeader navBase="/" shareHref="/share" />
      <section aria-labelledby="topics-title" style={{ padding: "48px 0 100px" }}>
        <div className="sw-ix-head">
          <div>
            <p style={{ ...eyebrow, margin: "0 0 12px" }}>The index</p>
            <h1 id="topics-title" style={sectionH2}>
              All topics <span style={tilde}>~</span>
            </h1>
            <p style={{ margin: "18px 0 0", maxWidth: 560, fontSize: 19, color: "var(--fg2)" }}>
              Every question people are answering, with its hard truth and where it stands.
            </p>
            <p className="sw-ix-stats">
              <span>
                <b>{topics.length}</b> questions
              </span>
              <span>
                <b>{answers.toLocaleString("en-US")}</b> answers
              </span>
              <span>
                <b>{truths}</b> {truths === 1 ? "hard truth" : "hard truths"}
              </span>
            </p>
          </div>
          <div className="sw-ix-head-art">
            <Drawing {...indexScene()} animate />
          </div>
        </div>

        <h2 className="sr-only">Categories</h2>
        <ul className="sw-chapters">
          {categories.map((c) => (
            <li key={c.name}>
              <Link href={categoryHref(c.name)} className="sw-chapter">
                <span className="sw-chapter-art">
                  <Drawing {...categoryScene(c.name)} />
                </span>
                <span className="sw-chapter-name">{c.name}</span>
                <span className="sw-chapter-count">{`${c.count} ${c.count === 1 ? "question" : "questions"} →`}</span>
              </Link>
            </li>
          ))}
        </ul>

        <TopicBrowser topics={topics} />
      </section>
      <CompactFooter />
    </PageShell>
  );
}
