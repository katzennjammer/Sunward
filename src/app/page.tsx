import Link from "next/link";
import { cookies } from "next/headers";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { HeroSearch } from "@/components/home/HeroSearch";
import { RevealOnScroll } from "@/components/home/RevealOnScroll";
import type { FeedTab } from "@/components/home/TopicFeed";
import { HomeSwitch } from "@/components/home/HomeSwitch";
import { toListItem, topicStatLine } from "@/data/topics/list";
import { getFeedPeople, getTopicStats, getTopics } from "@/lib/data";
import { SERIF, borderTop18, container } from "@/lib/styles";
import { HeroSun, HeroTower } from "@/components/art/HeroArt";
import { webSearchConfigured } from "@/lib/ai-web";

const TABS: FeedTab[] = ["foryou", "hot", "new", "top", "reliable", "disputed", "following"];

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const [topics, stats, people, jar, params] = await Promise.all([getTopics(), getTopicStats(), getFeedPeople(), cookies(), searchParams]);
  // Supabase keeps the session in a cookie named sb-<project>-auth-token: if it's there, start on the dashboard.
  const signedInHint = jar.getAll().some((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name));
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const sort = one(params.sort);
  const initialTab = TABS.find((t) => t === sort);
  const initialCat = one(params.cat) ?? null;
  const list = topics.map((t) => ({ ...toListItem(t, stats[t.slug]), top: people[t.slug]?.top ?? null, voices: people[t.slug]?.voices ?? [] }));
  const statLines = Object.fromEntries(list.map((t) => [t.slug, topicStatLine(t)]));

  // Hero (signed-out visitors): as simple as a search page, drawn in ink. The sun (the truth) at the top, the question
  // box in the middle, and the tower (everyone's knowledge, built together) below, with people climbing it and a crowd
  // round its foot, each with a viewpoint.
  const hero = (
    <section aria-labelledby="hero-title" className="sw-hero2">
      <div style={container}>
        <SiteHeader shareHref="/share" search={false} />
      </div>
      <div className="sw-hero2-main" style={container}>
        <HeroSun className="sw-hero2-sun" />
        <h1 id="hero-title" className="sr-only">
          Sunward: ask what you want to know
        </h1>
        <HeroSearch stats={statLines} center aiWeb={webSearchConfigured} />
      </div>
      <HeroTower className="sw-hero2-tower" />
    </section>
  );
  const footer = (
    <>
    <section aria-label="About Sunward" style={{ padding: "64px 0 90px", borderTop: borderTop18, display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,380px),1fr))", gap: 40, alignItems: "center" }}>
      <p style={{ margin: 0, fontFamily: SERIF, fontStyle: "italic", fontSize: "clamp(30px,3vw,44px)", lineHeight: 1.15 }}>
        A professor isn&apos;t more, a fisherman isn&apos;t less.
      </p>
      <div>
        <p style={{ margin: 0, fontSize: 19, color: "var(--fg2)" }}>
          Why we built Sunward, where the name comes from and how a question becomes a hard truth.
        </p>
        <Link href="/about" className="hv-gap" style={{ display: "inline-flex", gap: 10, marginTop: 16, fontSize: 19, fontWeight: 700 }}>
          About Sunward <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>

    <SiteFooter />
    </>
  );

  return (
    <div className="toi-home" style={{ minHeight: "100vh" }}>
      <RevealOnScroll />
      <HomeSwitch
        hero={hero}
        footer={footer}
        topics={list}
        signedInHint={signedInHint}
        initialTab={initialTab}
        initialCat={initialCat}
        aiWeb={webSearchConfigured}
      />
    </div>
  );
}
