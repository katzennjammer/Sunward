import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { ExploreView } from "@/components/explore/ExploreView";
import { EXPLORE_TOPICS, topicHref } from "@/data/content";
import { SERIF, tilde } from "@/lib/styles";

export function generateStaticParams() {
  return Object.keys(EXPLORE_TOPICS).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/explore/[slug]">): Promise<Metadata> {
  const topic = EXPLORE_TOPICS[(await params).slug];
  return { title: topic ? `Explore: ${topic.title} · Sunward` : "Sunward" };
}

export default async function ExplorePage({ params }: PageProps<"/explore/[slug]">) {
  const { slug } = await params;
  const topic = EXPLORE_TOPICS[slug];
  if (!topic) notFound();

  return (
    <PageShell>
      <SiteHeader navBase="/" signIn="link" shareHref={`/share?t=${slug}`} />

      <nav
        aria-label="Breadcrumb"
        style={{ padding: "28px 0 0", fontSize: 17, color: "#c9cdbf", display: "flex", gap: 10, flexWrap: "wrap" }}
      >
        <Link href="/#topics">Topics</Link>
        {topic.path.slice(0, -1).map((p) => (
          <span key={p} style={{ display: "contents" }}>
            <span aria-hidden="true">/</span>
            <span>{p}</span>
          </span>
        ))}
        <span aria-hidden="true">/</span>
        <Link href={topicHref(slug)}>{topic.path[topic.path.length - 1]}</Link>
        <span aria-hidden="true">/</span>
        <span style={{ color: "#f3eee2" }}>Explore</span>
      </nav>

      <section aria-labelledby="x-title" style={{ padding: "32px 0 100px" }}>
        <h1
          id="x-title"
          style={{
            margin: "0 0 12px",
            fontFamily: SERIF,
            fontWeight: 500,
            fontSize: "clamp(46px,6vw,92px)",
            lineHeight: 0.96,
            letterSpacing: "-.03em",
            color: "#ff7a4d",
            textWrap: "balance",
          }}
        >
          {`${topic.title} `}
          <span style={tilde}>~</span>
        </h1>
        <p style={{ margin: "0 0 36px", fontSize: 20, color: "#e4e1d6", maxWidth: 760 }}>
          Every viewpoint, grouped with the ones most like it. Each face is a group; each line is one
          person&apos;s path, crossing into the other groups they also talk about.
        </p>
        <ExploreView slug={slug} />
      </section>

      <CompactFooter />
    </PageShell>
  );
}
