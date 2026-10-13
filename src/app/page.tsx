import Link from "next/link";
import { cookies } from "next/headers";
import type { CSSProperties } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArrowUpRight, GlobeIcon, PrismIcon } from "@/components/icons";
import { BlurText } from "@/components/home/BlurText";
import { HeroTower, type Level } from "@/components/home/HeroTower";
import { HeroSearch } from "@/components/home/HeroSearch";
import { RevealOnScroll } from "@/components/home/RevealOnScroll";
import type { FeedTab } from "@/components/home/TopicFeed";
import { HomeSwitch } from "@/components/home/HomeSwitch";
import { topicHref } from "@/data/content";
import { MIN_ANSWERS, TRUTH_STATUS } from "@/data/topics/types";
import { sortTopics, toListItem, topicStatLine } from "@/data/topics/list";
import { getTopicStats, getTopics } from "@/lib/data";
import { SERIF, borderTop18, container } from "@/lib/styles";

/* eslint-disable @next/next/no-img-element -- plain <img> keeps the design's exact sizing */

const IMG = "/assets/images/";
const fmt = (n: number) => n.toLocaleString("en-US");

const heroBadge: CSSProperties = {
  alignSelf: "flex-start",
  display: "inline-flex",
  alignItems: "center",
  gap: 10,
  borderRadius: 999,
  padding: "5px 14px 5px 5px",
  fontSize: 14,
  color: "var(--fg)",
};
const statCard: CSSProperties = { flex: "1 1 150px", maxWidth: 220, padding: 20, borderRadius: 20 };

const TABS: FeedTab[] = ["foryou", "hot", "new", "top", "reliable", "disputed", "following"];

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const [topics, stats, jar, params] = await Promise.all([getTopics(), getTopicStats(), cookies(), searchParams]);
  // Supabase keeps the session in a cookie named sb-<project>-auth-token: if it's there, start on the dashboard.
  const signedInHint = jar.getAll().some((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name));
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const sort = one(params.sort);
  const initialTab = TABS.find((t) => t === sort);
  const initialCat = one(params.cat) ?? null;
  const list = topics.map((t) => toListItem(t, stats[t.slug]));
  const hot = sortTopics(list, "hot");
  const statLines = Object.fromEntries(list.map((t) => [t.slug, topicStatLine(t)]));
  const totalAnswers = list.reduce((n, t) => n + t.answers, 0);
  const heroStats = [
    { icon: <GlobeIcon />, value: fmt(list.length), label: list.length === 1 ? "Topic open for answers" : "Topics open for answers" },
    {
      icon: <PrismIcon />,
      value: fmt(totalAnswers || list.reduce((n, t) => n + t.groups, 0)),
      label: totalAnswers ? "Answers from real people" : "Sides of those questions mapped",
    },
  ];

  // The hero tower: the hottest topic, one tier per side, with its hard truth at the summit.
  const towerItem = hot[0];
  const tower = towerItem ? topics.find((t) => t.slug === towerItem.slug)! : null;
  const levels: Level[] = tower
    ? [
        ...tower.groups.map((g, i) => {
          const n = towerItem.perSide[i] ?? 0;
          return {
            label: g.name,
            value: towerItem.enough ? `${Math.round((n / towerItem.answers) * 100)}%` : n ? `${fmt(n)} ${n === 1 ? "answer" : "answers"}` : "No answers yet",
            // Biggest side at the bottom; before any answers, keep the topic's own order.
            weight: n || -i / 100,
            href: topicHref(tower.slug, i),
          };
        }),
        {
          label: `${towerItem.status === "draft" ? "Draft hard truth" : TRUTH_STATUS[towerItem.status].label}: “${tower.key0.word}”`,
          value: towerItem.agreePct !== null ? `${towerItem.agreePct}% back it` : `${towerItem.people}/${MIN_ANSWERS} people`,
          weight: 0,
          href: `${topicHref(tower.slug)}#hard-truth`,
          truth: true,
        },
      ]
    : [];
  const asked = hot.slice(0, 5);

  // Hero (signed-out visitors): full screen and always dark, with the 3D tower behind (wide screens) or below (phones) the text.
  const hero = (
    <section aria-labelledby="hero-title" className="sw-hero sw-force-dark">
      <div className="sw-hero-bg" aria-hidden="true">
        <img
          src={IMG + "pieter-bruegel-de-oude-de-val-van-icarus.jpg"}
          alt=""
          style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "60% 55%", display: "block", opacity: 0.14, filter: "blur(3px) saturate(1.1)", transform: "scale(1.06)" }}
        />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg,rgb(var(--hero-shade-rgb)) 0%,rgb(var(--hero-shade-rgb) / .82) 34%,rgb(var(--hero-shade-rgb) / .35) 70%,rgb(var(--hero-shade-rgb) / .6) 100%)" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,rgb(var(--hero-shade-rgb) / .55) 0%,transparent 22%,transparent 72%,rgb(var(--hero-shade-rgb)) 100%)" }} />
      </div>

      <div className="sw-hero-inner" style={container}>
        <SiteHeader shareHref="/share" search={false} />

        <div className="sw-hero-main">
          <Link href="/play" data-blur-in="" className="liquid-glass" style={{ ...heroBadge, animationDelay: "400ms" }}>
            <span style={{ background: "var(--fg)", color: "var(--bg)", borderRadius: 999, padding: "2px 9px", fontSize: 12, fontWeight: 600 }}>
              New
            </span>
            Daily game: spot the hard truth
            <ArrowUpRight size={14} />
          </Link>
          <BlurText
            id="hero-title"
            text="Everyone knows something ~"
            style={{
              margin: "22px 0 0",
              fontFamily: SERIF,
              fontWeight: 400,
              fontSize: "clamp(54px,6.4vw,92px)",
              lineHeight: 0.9,
              letterSpacing: "-.035em",
              color: "var(--fg)",
            }}
          />
          <p data-blur-in="" style={{ margin: "18px 0 0", maxWidth: 540, fontSize: 18, fontWeight: 300, lineHeight: 1.45, color: "var(--fg)", animationDelay: "800ms" }}>
            When you want to know something, ask Sunward. When you know something, say it here. Icarus flew toward the sun
            alone, and fell; here everyone reaches for the truth together, and every new idea is weighed by its reasons, not
            by who said it.
          </p>
          <div data-blur-in="" style={{ animationDelay: "1100ms" }}>
            <HeroSearch stats={statLines} />
          </div>
          <div data-blur-in="" style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 28, animationDelay: "1300ms" }}>
            {heroStats.map((s) => (
              <div key={s.label} className="liquid-glass" style={statCard}>
                <span style={{ color: "var(--fg2)" }}>{s.icon}</span>
                <div style={{ fontFamily: SERIF, fontSize: 40, letterSpacing: "-1px", lineHeight: 1, marginTop: 14 }}>{s.value}</div>
                <div style={{ marginTop: 6, fontSize: 14, lineHeight: 1.3, color: "var(--fg2)" }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {tower && <HeroTower levels={levels} topicTitle={tower.title} />}

        <div className="sw-hero-bottom" data-blur-in="" style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 12, padding: "24px 0 32px", animationDelay: "1400ms" }}>
          <p className="liquid-glass" style={{ margin: 0, borderRadius: 999, padding: "6px 16px", fontSize: 13, color: "var(--fg2)" }}>
            People are asking
          </p>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexWrap: "wrap", gap: "4px clamp(20px,3vw,36px)", maxWidth: 640 }}>
            {asked.map((t) => (
              <li key={t.slug}>
                <Link href={topicHref(t.slug)} className="hv-color" style={{ fontFamily: SERIF, fontSize: "clamp(20px,1.9vw,26px)", letterSpacing: "-.02em", color: "var(--fg)" }}>
                  {t.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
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
