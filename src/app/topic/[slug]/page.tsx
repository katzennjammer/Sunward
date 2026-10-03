import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Suspense, type CSSProperties } from "react";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { EverySide } from "@/components/topic/EverySide";
import { HealthNote } from "@/components/topic/HealthNote";
import { SearchQueryNote } from "@/components/topic/SearchQueryNote";
import { Explorer } from "@/components/explore/Explorer";
import { TOPICS, getTopicDetail, getTopicSummary } from "@/data/content";
import { getExploreTopic, type ExploreTopic } from "@/data/fitness";
import { Marked } from "@/lib/marked";
import { SERIF, borderTop18, markStyle, tilde } from "@/lib/styles";

export function generateStaticParams() {
  return TOPICS.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: PageProps<"/topic/[slug]">): Promise<Metadata> {
  const slug = (await params).slug;
  const title = getExploreTopic(slug)?.title ?? getTopicDetail(slug)?.title;
  return { title: title ? `${title} · Sunward` : "Sunward" };
}

const truthP: CSSProperties = {
  margin: 0,
  fontFamily: SERIF,
  fontSize: "clamp(28px,3vw,42px)",
  lineHeight: 1.2,
  textWrap: "pretty",
};
const statNum: CSSProperties = { fontFamily: SERIF, fontSize: 34, color: "var(--fg)", fontWeight: 500 };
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
  const slug = (await params).slug;
  const explore = getExploreTopic(slug);
  if (explore) return <ExploreTopicPage topic={explore} />;

  const topic = getTopicDetail(slug);
  if (!topic) notFound();
  const health = getTopicSummary(slug)?.health;

  const shareHref = `/share?t=${topic.slug}`;
  const truthMark = markStyle(8, 8);
  const rows = topic.consensus;

  return (
    <PageShell>
      <SiteHeader navBase="/" signIn="link" shareHref={shareHref} />

      <nav
        aria-label="Breadcrumb"
        style={{ padding: "28px 0 0", fontSize: 17, color: "var(--fg3)", display: "flex", gap: 10, flexWrap: "wrap" }}
      >
        <Link href="/#topics">Topics</Link>
        <span aria-hidden="true">/</span>
        <span>{topic.category}</span>
        <span aria-hidden="true">/</span>
        <span style={{ color: "var(--fg)" }}>{topic.title}</span>
      </nav>

      <section aria-labelledby="t-title" style={{ padding: "36px 0 56px" }}>
        <div
          style={{ display: "flex", flexWrap: "wrap", alignItems: "end", justifyContent: "space-between", gap: 24 }}
        >
          <h1 id="t-title" style={topicH1}>
            {`${topic.title} `}
            <span style={tilde}>~</span>
          </h1>
          <div style={{ display: "flex", gap: 28, fontSize: 18, color: "var(--fg2)" }}>
            <span>
              <strong style={statNum}>{topic.viewpoints}</strong> viewpoints
            </span>
            <span>
              <strong style={statNum}>{topic.kindsOfPeople}</strong> kinds of people
            </span>
          </div>
        </div>
        {health && <HealthNote />}
        <Suspense>
          <SearchQueryNote />
        </Suspense>

        <div
          role="region"
          aria-labelledby="ht-label"
          style={{
            marginTop: 40,
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,340px),1fr))",
            gap: "28px 48px",
            alignItems: "center",
            padding: "clamp(28px,4vw,48px)",
            background: "var(--inv-bg)",
            color: "var(--inv-fg)",
            borderRadius: 32,
          }}
        >
          <div>
            <p
              id="ht-label"
              style={{
                margin: "0 0 14px",
                fontSize: 15,
                fontWeight: 700,
                letterSpacing: ".16em",
                textTransform: "uppercase",
                color: "var(--inv-accent)",
              }}
            >
              {topic.hardTruth.label}
            </p>
            <p style={truthP}>
              <Marked text={topic.hardTruth.normal} markStyle={truthMark} />
            </p>
          </div>
          <dl style={{ margin: 0, display: "grid", gap: 0, fontSize: 18 }}>
            {rows.map((row, i) => (
              <div
                key={row.term}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 16,
                  padding: "14px 0",
                  ...(i < rows.length - 1 ? { borderBottom: "1px solid rgb(var(--inv-fg-rgb) / .18)" } : null),
                }}
              >
                <dt style={{ fontWeight: 700 }}>{row.term}</dt>
                <dd style={{ margin: 0 }}>{row.detail}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <EverySide topic={topic} />

      <ShareCta href={shareHref} />

      <CompactFooter />
    </PageShell>
  );
}

/** Pages for topics with a 3D answer explorer (currently "How do I get fit?"). */
function ExploreTopicPage({ topic }: { topic: ExploreTopic }) {
  const summary = getTopicSummary(topic.slug);
  const shareHref = `/share?t=${topic.slug}`;
  return (
    <PageShell>
      <SiteHeader navBase="/" signIn="link" shareHref={shareHref} />

      <nav
        aria-label="Breadcrumb"
        style={{ padding: "28px 0 0", fontSize: 17, color: "var(--fg3)", display: "flex", gap: 10, flexWrap: "wrap" }}
      >
        <Link href="/#topics">Topics</Link>
        <span aria-hidden="true">/</span>
        <span>{summary?.health ? "Health" : "Topics"}</span>
        <span aria-hidden="true">/</span>
        <span style={{ color: "var(--fg)" }}>{topic.title}</span>
      </nav>

      <section aria-labelledby="t-title" style={{ padding: "36px 0 40px" }}>
        <h1 id="t-title" style={topicH1}>
          {`${topic.title} `}
          <span style={tilde}>~</span>
        </h1>
        {summary?.health && <HealthNote />}
        <Suspense>
          <SearchQueryNote />
        </Suspense>
      </section>

      <Explorer topic={topic} />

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
