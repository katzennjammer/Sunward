import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { TopicBrowser } from "@/components/TopicBrowser";
import { categorySlug } from "@/data/content";
import { getTopicListWithPeople } from "@/lib/data";
import { sectionH2, tilde } from "@/lib/styles";

async function find(slug: string) {
  const topics = await getTopicListWithPeople();
  const name = [...new Set(topics.map((t) => t.category))].find((c) => categorySlug(c) === slug);
  return name ? { name, topics: topics.filter((t) => t.category === name) } : null;
}

export async function generateMetadata({ params }: PageProps<"/topics/[category]">): Promise<Metadata> {
  const c = await find((await params).category);
  return { title: c ? `${c.name} · Sunward` : "Sunward" };
}

/** One category (Health, Money, …): its topics, with filters. */
export default async function CategoryPage({ params }: PageProps<"/topics/[category]">) {
  const c = await find((await params).category);
  if (!c) notFound();
  const answers = c.topics.reduce((n, t) => n + t.answers, 0);
  const truths = c.topics.filter((t) => t.status === "hard_truth").length;
  return (
    <PageShell wide>
      <SiteHeader navBase="/" shareHref="/share" />
      <nav aria-label="Breadcrumb" style={{ padding: "28px 0 0", fontSize: 17, color: "var(--fg3)", display: "flex", gap: 10 }}>
        <Link href="/topics">Topics</Link>
        <span aria-hidden="true">/</span>
        <span style={{ color: "var(--fg)" }}>{c.name}</span>
      </nav>
      <section aria-labelledby="cat-title" style={{ padding: "36px 0 100px" }}>
        <h1 id="cat-title" style={sectionH2}>
          {c.name} <span style={tilde}>~</span>
        </h1>
        <p style={{ margin: "18px 0 36px", fontSize: 19, color: "var(--fg2)" }}>
          {`${c.topics.length} ${c.topics.length === 1 ? "topic" : "topics"} · ${answers.toLocaleString("en-US")} answers · ${truths} ${truths === 1 ? "hard truth" : "hard truths"}`}
        </p>
        <TopicBrowser topics={c.topics} fixedCategory={c.name} />
      </section>
      <CompactFooter />
    </PageShell>
  );
}
