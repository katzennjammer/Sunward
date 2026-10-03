import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { HealthNote } from "@/components/topic/HealthNote";
import { RealAnswers } from "@/components/topic/RealAnswers";
import { TopicView } from "@/components/topic/TopicView";
import { TOPICS } from "@/data/content";
import { getTopicData } from "@/data/topics";
import { SERIF, borderTop18, tilde } from "@/lib/styles";

export function generateStaticParams() {
  return TOPICS.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: PageProps<"/topic/[slug]">): Promise<Metadata> {
  const topic = getTopicData((await params).slug);
  return { title: topic ? `${topic.title} · Sunward` : "Sunward" };
}

const topicH1: CSSProperties = {
  margin: 0,
  fontFamily: SERIF,
  fontWeight: 500,
  fontSize: "clamp(54px,7vw,112px)",
  lineHeight: 0.94,
  letterSpacing: "-.03em",
  color: "var(--accent-text)",
  textWrap: "balance",
};

export default async function TopicPage({ params }: PageProps<"/topic/[slug]">) {
  const topic = getTopicData((await params).slug);
  if (!topic) notFound();
  const shareHref = `/share?t=${topic.slug}`;

  return (
    <PageShell>
      <SiteHeader navBase="/" shareHref={shareHref} />

      <nav
        aria-label="Breadcrumb"
        style={{ padding: "28px 0 0", fontSize: 17, color: "var(--fg3)", display: "flex", gap: 10, flexWrap: "wrap" }}
      >
        <Link href="/topics">Topics</Link>
        <span aria-hidden="true">/</span>
        <span>{topic.category}</span>
        <span aria-hidden="true">/</span>
        <span style={{ color: "var(--fg)" }}>{topic.title}</span>
      </nav>

      <section aria-labelledby="t-title" style={{ padding: "36px 0 0" }}>
        <h1 id="t-title" style={topicH1}>
          {`${topic.title} `}
          <span style={tilde}>~</span>
        </h1>
        {topic.health && <HealthNote />}
        <div style={{ marginTop: 28 }}>
          <TopicView topic={topic} />
        </div>
        <div style={{ paddingBottom: 60 }}>
          <RealAnswers slug={topic.slug} shareHref={shareHref} />
        </div>
      </section>

      <ShareCta href={shareHref} />

      <CompactFooter />
    </PageShell>
  );
}

function ShareCta({ href }: { href: string }) {
  return (
    <section
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,380px),1fr))",
        gap: 40,
        alignItems: "center",
        padding: "80px 0",
        borderTop: borderTop18,
      }}
    >
      <h2
        style={{
          margin: 0,
          fontFamily: SERIF,
          fontWeight: 500,
          fontSize: "clamp(44px,5vw,76px)",
          lineHeight: 1,
          color: "var(--accent-text)",
        }}
      >
        Know something about this? <span style={tilde}>~</span>
      </h2>
      <div>
        <p style={{ margin: 0, fontSize: 21, color: "var(--fg2)" }}>
          Your experience counts as much as anyone&apos;s. Add your side and explain why you think so.
        </p>
        <Link
          href={href}
          className="hv-accent-btn"
          style={{
            display: "inline-block",
            marginTop: 24,
            fontSize: 19,
            fontWeight: 700,
            color: "var(--on-accent)",
            background: "var(--accent)",
            borderRadius: 999,
            padding: "16px 28px",
          }}
        >
          Share your viewpoint →
        </Link>
      </div>
    </section>
  );
}
