import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { EverySide } from "@/components/topic/EverySide";
import { EXPLORE_TOPICS, TOPICS, exploreHref, getTopicDetail } from "@/data/content";
import { Marked } from "@/lib/marked";
import { SERIF, borderTop18, markStyle, tilde } from "@/lib/styles";

export function generateStaticParams() {
  return TOPICS.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: PageProps<"/topic/[slug]">): Promise<Metadata> {
  const topic = getTopicDetail((await params).slug);
  return { title: topic ? `${topic.title} · Sunward` : "Sunward" };
}

const truthP: CSSProperties = {
  margin: 0,
  fontFamily: SERIF,
  fontSize: "clamp(28px,3vw,42px)",
  lineHeight: 1.2,
  textWrap: "pretty",
};
const statNum: CSSProperties = { fontFamily: SERIF, fontSize: 34, color: "#f3eee2", fontWeight: 500 };

export default async function TopicPage({ params }: PageProps<"/topic/[slug]">) {
  const { slug } = await params;
  const topic = getTopicDetail(slug);
  if (!topic) notFound();

  const shareHref = `/share?t=${topic.slug}`;
  const truthMark = markStyle(8, 8);
  const rows = topic.consensus;

  return (
    <PageShell>
      <SiteHeader navBase="/" signIn="link" shareHref={shareHref} />

      <nav
        aria-label="Breadcrumb"
        style={{ padding: "28px 0 0", fontSize: 17, color: "#c9cdbf", display: "flex", gap: 10, flexWrap: "wrap" }}
      >
        <Link href="/#topics">Topics</Link>
        <span aria-hidden="true">/</span>
        <span>{topic.category}</span>
        <span aria-hidden="true">/</span>
        <span style={{ color: "#f3eee2" }}>{topic.title}</span>
      </nav>

      <section aria-labelledby="t-title" style={{ padding: "36px 0 56px" }}>
        <div
          style={{ display: "flex", flexWrap: "wrap", alignItems: "end", justifyContent: "space-between", gap: 24 }}
        >
          <h1
            id="t-title"
            style={{
              margin: 0,
              fontFamily: SERIF,
              fontWeight: 500,
              fontSize: "clamp(54px,7vw,112px)",
              lineHeight: 0.94,
              letterSpacing: "-.03em",
              color: "#ff7a4d",
              textWrap: "balance",
            }}
          >
            {`${topic.title} `}
            <span style={tilde}>~</span>
          </h1>
          <div style={{ display: "flex", gap: 28, fontSize: 18, color: "#e4e1d6" }}>
            <span>
              <strong style={statNum}>{topic.viewpoints}</strong> viewpoints
            </span>
            <span>
              <strong style={statNum}>{topic.kindsOfPeople}</strong> kinds of people
            </span>
          </div>
        </div>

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
            background: "#f3eee2",
            color: "#17231c",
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
                color: "#a33a12",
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
                  ...(i < rows.length - 1 ? { borderBottom: "1px solid rgba(23,35,28,.18)" } : null),
                }}
              >
                <dt style={{ fontWeight: 700 }}>{row.term}</dt>
                <dd style={{ margin: 0 }}>{row.detail}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {EXPLORE_TOPICS[slug] ? (
        <Link
          href={exploreHref(slug)}
          className="hv-outline"
          style={{
            display: "inline-block",
            margin: "0 0 36px",
            fontSize: 18,
            fontWeight: 700,
            border: "1px solid rgba(243,238,226,.45)",
            borderRadius: 999,
            padding: "12px 24px",
          }}
        >
          Explore thousands of viewpoints on this topic →
        </Link>
      ) : null}

      <EverySide topic={topic} />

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
            color: "#ff7a4d",
          }}
        >
          Know something about this? <span style={tilde}>~</span>
        </h2>
        <div>
          <p style={{ margin: 0, fontSize: 21, color: "#e4e1d6" }}>
            Your experience counts as much as anyone&apos;s. Add your side and explain why you think so.
          </p>
          <Link
            href={shareHref}
            className="hv-accent-btn"
            style={{
              display: "inline-block",
              marginTop: 24,
              fontSize: 19,
              fontWeight: 700,
              color: "#17231c",
              background: "#ff7a4d",
              borderRadius: 999,
              padding: "16px 28px",
            }}
          >
            Share your viewpoint →
          </Link>
        </div>
      </section>

      <CompactFooter />
    </PageShell>
  );
}
