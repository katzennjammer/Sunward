import Link from "next/link";
import { cookies } from "next/headers";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { HeroSearch } from "@/components/home/HeroSearch";
import { RevealOnScroll } from "@/components/home/RevealOnScroll";
import type { FeedTab } from "@/components/home/TopicFeed";
import { HomeSwitch } from "@/components/home/HomeSwitch";
import { sortTopics, toListItem, topicStatLine } from "@/data/topics/list";
import { getFeedPeople, getTopicStats, getTopics } from "@/lib/data";
import { SERIF, borderTop18, container } from "@/lib/styles";

/* eslint-disable @next/next/no-img-element -- plain <img> keeps the design's exact sizing */

const IMG = "/assets/images/";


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
  const hot = sortTopics(list, "hot");
  const statLines = Object.fromEntries(list.map((t) => [t.slug, topicStatLine(t)]));
  // The featured topic (the hottest), for the signed-in dashboard.
  const towerItem = hot[0];

  // Hero (signed-out visitors): as simple as a search page. The sun (the truth) at the top, the question box in the
  // middle, and Bruegel's tower (everyone's knowledge, built together) rising toward it from below.
  const hero = (
    <section aria-labelledby="hero-title" className="sw-hero2 sw-force-dark">
      <div style={container}>
        <SiteHeader shareHref="/share" search={false} />
      </div>
      <div className="sw-hero2-main" style={container}>
        <span className="sw-hero2-sun" aria-hidden="true">
          <img src={IMG + "nasa-sdo-sun-disc.jpg"} alt="" />
        </span>
        <h1 id="hero-title" className="sw-hero2-title">
          Everyone knows something <span style={{ fontStyle: "italic" }}>~</span>
        </h1>
        <p className="sw-hero2-sub">Ask what you want to know. Share what you know. Together we find the hard truth.</p>
        <HeroSearch stats={statLines} center />
      </div>
      <div className="sw-hero2-tower" aria-hidden="true">
        <img src={IMG + "pieter-bruegel-little-tower-of-babel-rotterdam-900.jpg"} alt="" />
      </div>
      <p className="sw-hero2-credit">Sun: NASA/SDO · Tower: Pieter Bruegel the Elder, c. 1563</p>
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
        tower={towerItem ?? null}
        signedInHint={signedInHint}
        initialTab={initialTab}
        initialCat={initialCat}
      />
    </div>
  );
}
