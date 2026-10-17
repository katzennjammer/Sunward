import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Suspense, type CSSProperties } from "react";
import { FollowTopicButton } from "@/components/FollowTopicButton";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { ExternalResults, ExternalResultsLoading } from "@/components/search/ExternalResults";
import { HealthNote } from "@/components/topic/HealthNote";
import { WebOverviewSection } from "@/components/web/WebOverviewSection";
import { TopicView } from "@/components/topic/TopicView";
import { categoryHref } from "@/data/content";
import { plain } from "@/data/topics/stats";
import { timeAgo } from "@/data/topics/list";
import { getTopicSummaries, getTopic, getTopicAnswers, getTopicTruth, getTopicUpdates } from "@/lib/data";
import { SERIF, borderTop18, eyebrow, tilde } from "@/lib/styles";
import { AnswerLink } from "@/components/AnswerLink";

export async function generateMetadata({ params }: PageProps<"/topic/[slug]">): Promise<Metadata> {
  const topic = await getTopic((await params).slug);
  if (!topic) return { title: "Sunward" };
  return { title: `${topic.title} · Sunward`, description: `The hard truth: ${plain(topic.hardTruth.text)} See every side on Sunward.` };
}

const topicH1: CSSProperties = {
  margin: 0,
  fontFamily: SERIF,
  fontWeight: 500,
  fontSize: "clamp(40px,5vw,72px)",
  lineHeight: 1,
  letterSpacing: "-.03em",
  color: "var(--fg)",
  textWrap: "balance",
};

export default async function TopicPage({ params }: PageProps<"/topic/[slug]">) {
  const topic = await getTopic((await params).slug);
  if (!topic) notFound();
  const [answers, updates, summaries] = await Promise.all([getTopicAnswers(topic), getTopicUpdates(topic.slug), getTopicSummaries(topic)]);
  const truth = await getTopicTruth(topic, answers);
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
        <Link href={categoryHref(topic.category)}>
          {topic.category}
        </Link>
        <span aria-hidden="true">/</span>
        <span style={{ color: "var(--fg)" }}>{topic.title}</span>
      </nav>

      <section aria-labelledby="t-title" style={{ padding: "36px 0 0" }}>
        <h1 id="t-title" style={topicH1}>
          {`${topic.title} `}
          <span style={tilde}>~</span>
        </h1>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px 16px", marginTop: 22 }}>
          <FollowTopicButton slug={topic.slug} title={topic.title} />
          <span style={{ fontSize: 15, color: "var(--fg3)" }}>Follow to hear when the hard truth changes.</span>
        </div>
        {topic.health && <HealthNote />}
        <div style={{ marginTop: 28 }}>
          <TopicView topic={topic} initialAnswers={answers} initialTruth={truth} summaries={summaries.sides} inShort={summaries.inShort} />
        </div>
        {/* Outside the site: the AI overview of the web (when switched on), then Wikipedia and research reviews. Never counted as Sunward answers. */}
        <Suspense fallback={null}>
          <WebOverviewSection question={topic.title} health={topic.health} />
        </Suspense>
        <Suspense fallback={<ExternalResultsLoading />}>
          <ExternalResults query={topic.title} health={topic.health} />
        </Suspense>
      </section>

      {updates.length > 0 && (
        <section aria-labelledby="updates-title" style={{ padding: "48px 0", borderTop: borderTop18 }}>
          <p style={{ ...eyebrow, margin: "0 0 8px" }}>History</p>
          <h2 id="updates-title" style={{ margin: 0, fontFamily: SERIF, fontWeight: 400, fontSize: "clamp(32px,3.4vw,46px)", lineHeight: 1 }}>
            Updates on this topic
          </h2>
          <ol style={{ listStyle: "none", margin: "20px 0 0", padding: 0, display: "grid", gap: 12, maxWidth: 820 }}>
            {updates.map((u) => (
              <li key={u.id} className="sw-card" style={{ borderRadius: 12, padding: "16px 20px" }}>
                <p style={{ margin: 0, fontSize: 13, color: "var(--fg3)" }}>
                  <span suppressHydrationWarning>{`${u.kind === "hard_truth" ? "New hard truth" : "Update"} · ${timeAgo(u.created_at)}`}</span>
                </p>
                {u.kind === "hard_truth" && u.body ? (
                  <p style={{ margin: "4px 0 0", fontSize: 18, fontWeight: 600 }}>{u.body}</p>
                ) : (
                  <>
                    <p style={{ margin: "4px 0 0", fontSize: 18, fontWeight: 600 }}>{u.title}</p>
                    {u.body && <p style={{ margin: "4px 0 0", fontSize: 16, color: "var(--fg2)" }}>{u.body}</p>}
                  </>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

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
          color: "var(--fg)",
        }}
      >
        Know something about this? <span style={tilde}>~</span>
      </h2>
      <div>
        <p style={{ margin: 0, fontSize: 21, color: "var(--fg2)" }}>
          Your experience counts as much as anyone&apos;s. Add your side and explain why you think so.
        </p>
        <AnswerLink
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
        </AnswerLink>
      </div>
    </section>
  );
}
