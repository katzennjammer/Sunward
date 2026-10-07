import Link from "next/link";
import type { CSSProperties } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { TopicCard } from "@/components/TopicCard";
import { ArrowUpRight, AskIcon, GlobeIcon, LightbulbIcon, PrismIcon } from "@/components/icons";
import { BlurText } from "@/components/home/BlurText";
import { HeroTower } from "@/components/home/HeroTower";
import type { Level } from "@/components/home/TowerScene";
import { HeroSearch } from "@/components/home/HeroSearch";
import { RevealOnScroll } from "@/components/home/RevealOnScroll";
import { TrendingFeed } from "@/components/home/TrendingFeed";
import {
  CONTRIBUTORS,
  FEATURED_TOPIC_SLUG,
  POPULAR_TOPIC_CARDS,
  topicHref,
} from "@/data/content";
import { getTrending } from "@/data/trending";
import { TOPIC_DATA } from "@/data/topics";
import { answerStats, generateAnswers } from "@/data/topics/answers";
import { DEFAULT_COUNT } from "@/data/topics/types";
import { getTopicList, topicStatLine } from "@/data/topics/summary";
import { Marked } from "@/lib/marked";
import { SERIF, borderTop18, container, eyebrow, markStyle, sectionH2, tilde } from "@/lib/styles";

/* eslint-disable @next/next/no-img-element -- plain <img> keeps the design's exact sizing and hover transforms */

const IMG = "/assets/images/";
const cover = (pos?: string, extra?: CSSProperties): CSSProperties => ({
  width: "100%",
  height: "100%",
  objectFit: "cover",
  ...(pos ? { objectPosition: pos } : null),
  display: "block",
  ...extra,
});
const bodyCopy: CSSProperties = { fontSize: 21, color: "var(--fg2)", textWrap: "pretty" };
const dlRow: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(150px,200px) 1fr",
  gap: 16,
  padding: "18px 0",
  borderTop: "1px solid rgb(var(--fg-rgb) / .2)",
};
const dt: CSSProperties = { ...eyebrow, letterSpacing: ".14em", paddingTop: 3 };
const dd: CSSProperties = { margin: 0, fontSize: 20 };
const arrowLink: CSSProperties = { display: "inline-flex", gap: 12, fontSize: 20, fontWeight: 700 };
const nameP: CSSProperties = { margin: "16px 0 0", fontSize: 20, color: "var(--fg2)", textWrap: "pretty" };

/** Hero tower tiers: one colour per side (the terrace line and its label dot). */
const RAY_COLORS = ["#ff4d3d", "#ff8a3d", "#ffd23f", "#5fe08a", "#4da3ff", "#9b6bff"];
/** Topic names along the bottom of the hero. */
const BOTTOM_TOPIC_SLUGS = ["lose-weight", "get-fit", "sleep", "money", "exams"];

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
const howCard: CSSProperties = { display: "flex", flexDirection: "column", minHeight: 360, padding: 24, borderRadius: 20 };

const HOW = [
  {
    title: "Ask or share",
    icon: <AskIcon />,
    tags: ["Your own words", "Any topic", "Your side"],
    body: "Ask a question the way you would ask a friend, or add what you know from your own life or work.",
    link: "Share a viewpoint",
    href: "/share",
  },
  {
    title: "See every side",
    icon: <PrismIcon />,
    tags: ["Prism", "Brain Form", "3D maze", "Who says what"],
    body: "Every answer is grouped into its side. Turn through them and read who wrote each one and why.",
    link: "See an example",
    href: topicHref(FEATURED_TOPIC_SLUG),
  },
  {
    title: "Find the hard truth",
    icon: <LightbulbIcon />,
    tags: ["Key 0", "% agree", "Daily game"],
    body: "The part all sides agree on is pulled out and shown at the top, with the shared word marked.",
    link: "Read a hard truth",
    href: topicHref(FEATURED_TOPIC_SLUG),
  },
];

export default function HomePage() {
  const topicList = getTopicList();
  const topicItems = Object.values(topicList);
  const statLines = Object.fromEntries(topicItems.map((t) => [t.slug, topicStatLine(t)]));
  const heroStats = [
    { icon: <GlobeIcon />, value: String(topicItems.length), label: "Topics people are answering" },
    { icon: <PrismIcon />, value: String(Object.values(TOPIC_DATA).reduce((n, t) => n + t.groups.length, 0)), label: "Sides of those questions mapped" },
  ];
  const featured = TOPIC_DATA[FEATURED_TOPIC_SLUG];
  const featuredStats = answerStats(featured, generateAnswers(featured, DEFAULT_COUNT));
  const featuredMark = markStyle(6, 6);

  // The hero tower: one tier per group of the featured topic, with the hard truth at the summit.
  const levels: Level[] = [
    ...featured.groups.map((g, i) => ({
      label: g.name,
      pct: Math.round(featuredStats.perGroup[i].pct),
      lit: featuredStats.perGroup[i].count ? featuredStats.perGroup[i].key0 / featuredStats.perGroup[i].count : 0,
      href: `${topicHref(featured.slug)}?group=${i}`,
      color: RAY_COLORS[i % RAY_COLORS.length],
    })),
    {
      label: `Hard truth: “${featured.key0.word}”`,
      pct: featuredStats.agreePct,
      href: topicHref(featured.slug),
      lit: 1,
      color: "#fff6ea",
      truth: true,
    },
  ];
  const asked = BOTTOM_TOPIC_SLUGS.map((slug) => topicList[slug]).filter(Boolean);

  return (
    <div className="toi-home" style={{ minHeight: "100vh" }}>
      <RevealOnScroll />

      {/* Hero: full screen and always dark, with the 3D tower behind (wide screens) or below (phones) the text */}
      <section aria-labelledby="hero-title" className="sw-hero sw-force-dark">
        <div className="sw-hero-bg" aria-hidden="true">
          <img
            src={IMG + "pieter-bruegel-de-oude-de-val-van-icarus.jpg"}
            alt=""
            style={cover("60% 55%", { opacity: 0.22, filter: "blur(2px) saturate(1.1)", transform: "scale(1.06)" })}
          />
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg,#000 0%,rgba(0,0,0,.82) 34%,rgba(0,0,0,.35) 70%,rgba(0,0,0,.6) 100%)" }} />
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,rgba(0,0,0,.55) 0%,transparent 22%,transparent 72%,#000 100%)" }} />
        </div>

        <div className="sw-hero-inner" style={container}>
          <SiteHeader shareHref="/share" search={false} />

          <div className="sw-hero-main">
            <Link href="/play" data-blur-in="" className="liquid-glass" style={{ ...heroBadge, animationDelay: "400ms" }}>
              <span style={{ background: "var(--fg)", color: "#000", borderRadius: 999, padding: "2px 9px", fontSize: 12, fontWeight: 600 }}>
                New
              </span>
              Daily game: guess today’s hard truth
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
              Icarus flew toward the sun alone, and fell. Here students, grandparents, farmers and professors reach for
              the truth together: every question built up side by side, like a tower, toward the one part they all agree on.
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

          <HeroTower levels={levels} topicTitle={featured.title} />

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

      {/* How it works: three glass cards over the sun */}
      <section id="how" aria-labelledby="how-title" className="sw-force-dark" style={{ position: "relative", overflow: "hidden", scrollMarginTop: 0 }}>
        <div aria-hidden="true" style={{ position: "absolute", inset: 0 }}>
          <img
            src={IMG + "nasa-sdo-sun-filament.jpg"}
            alt=""
            style={{ position: "absolute", left: "50%", bottom: "-58%", width: "max(1400px,140%)", transform: "translateX(-50%)", opacity: 0.55 }}
          />
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,#000 0%,rgba(0,0,0,.7) 45%,rgba(0,0,0,.35) 100%)" }} />
        </div>
        <div style={{ ...container, position: "relative", display: "flex", flexDirection: "column", minHeight: "100svh", padding: "96px clamp(20px,4vw,56px) 40px" }}>
          <div data-reveal="">
            <p style={{ margin: "0 0 20px", fontSize: 15, color: "var(--fg2)" }}>{"// How it works"}</p>
            <h2
              id="how-title"
              style={{ margin: 0, fontFamily: SERIF, fontWeight: 400, fontSize: "clamp(52px,7vw,96px)", lineHeight: 0.92, letterSpacing: "-.035em" }}
            >
              Every side,
              <br />
              built together
            </h2>
          </div>
          <ol className="sw-how-grid" style={{ listStyle: "none", margin: "auto 0 0", padding: "64px 0 0" }}>
            {HOW.map((h) => (
              <li key={h.title} data-reveal="" className="liquid-glass" style={howCard}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                  <span className="liquid-glass" style={{ display: "grid", placeItems: "center", flex: "none", width: 44, height: 44, borderRadius: 12 }}>
                    {h.icon}
                  </span>
                  <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 6 }}>
                    {h.tags.map((t) => (
                      <li key={t} className="liquid-glass" style={{ borderRadius: 999, padding: "4px 12px", fontSize: 12, color: "var(--fg2)", whiteSpace: "nowrap" }}>
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
                <div style={{ flex: 1, minHeight: 48 }} />
                <h3 style={{ margin: 0, fontFamily: SERIF, fontWeight: 400, fontSize: "clamp(32px,3vw,40px)", letterSpacing: "-1px", lineHeight: 1 }}>
                  {h.title}
                </h3>
                <p style={{ margin: "12px 0 0", fontSize: 16, fontWeight: 300, lineHeight: 1.45, color: "var(--fg2)", maxWidth: "34ch" }}>{h.body}</p>
                <Link href={h.href} className="hv-gap" style={{ display: "inline-flex", alignItems: "center", gap: 8, marginTop: 18, fontWeight: 600, fontSize: 16 }}>
                  {h.link} <ArrowUpRight size={14} />
                </Link>
              </li>
            ))}
          </ol>
          <p style={{ margin: "28px 0 0", fontSize: 13, color: "var(--fg3)" }}>
            Photos of the sun: NASA / Solar Dynamics Observatory. Painting behind the top of the page: after Pieter Bruegel the
            Elder, Landscape with the Fall of Icarus, c. 1560.
          </p>
        </div>
      </section>

      <div style={container}>
      {/* Trending feed */}
      <TrendingFeed tabs={getTrending()} />

      {/* Featured topic */}
      <section
        aria-labelledby="featured-title"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,420px),1fr))",
          gap: 64,
          alignItems: "center",
          padding: "110px 0",
          borderTop: borderTop18,
        }}
      >
        <div data-reveal="" style={{ maxWidth: 500, width: "100%", justifySelf: "center" }}>
          <div
            style={{ aspectRatio: "3/4", borderRadius: "999px 999px 0 0", overflow: "hidden", background: "var(--surface)" }}
          >
            <img
              src={IMG + "johannes-vermeer-het-melkmeisje-google-art-project.jpg"}
              alt="Vermeer's The Milkmaid: a woman pouring milk at a table with bread"
              className="hv-zoom-5"
              style={cover("50% 40%", { transition: "transform 1.6s ease" })}
            />
          </div>
          <p style={{ margin: "14px 0 0", fontSize: 15, color: "var(--fg3)" }}>Johannes Vermeer, The Milkmaid, c. 1658</p>
        </div>
        <div data-reveal="">
          <p style={{ ...eyebrow, margin: "0 0 18px" }}>Featured topic · this week</p>
          <h2
            id="featured-title"
            style={{ ...sectionH2, textWrap: "balance" }}
          >
            {`${featured.title} `}
            <span style={tilde}>~</span>
          </h2>
          <div className="liquid-glass" style={{ marginTop: 32, padding: "28px 30px", borderRadius: 20 }}>
            <p style={{ ...eyebrow, margin: "0 0 10px", color: "var(--accent-text)" }}>The hard truth</p>
            <p style={{ margin: 0, fontSize: 25, lineHeight: 1.4, textWrap: "pretty" }}>
              <Marked text={featured.hardTruth.text} markStyle={featuredMark} />
            </p>
          </div>
          <dl style={{ margin: "32px 0 0" }}>
            <div style={dlRow}>
              <dt style={dt}>Viewpoints</dt>
              <dd style={dd}>{featuredStats.total.toLocaleString("en-US")} · {featuredStats.agreePct}% agree</dd>
            </div>
            <div style={dlRow}>
              <dt style={dt}>Shared by</dt>
              <dd style={dd}>{featured.sharedBy}</dd>
            </div>
            <div style={{ ...dlRow, borderBottom: "1px solid rgb(var(--fg-rgb) / .2)" }}>
              <dt style={dt}>Key 0</dt>
              <dd style={dd}>
                <span style={{ color: "var(--accent-text)", fontWeight: 700 }}>{`“${featured.key0.word}”`}</span> · the word
                every side uses
              </dd>
            </div>
          </dl>
          <Link
            href={topicHref(featured.slug)}
            className="hv-gap"
            style={{ ...arrowLink, marginTop: 30 }}
          >
            See every side <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      {/* Mission */}
      <section
        aria-labelledby="mission-title"
        className="toi-mission"
        style={{
          position: "relative",
          padding: "130px 0",
          borderTop: borderTop18,
          display: "grid",
          gridTemplateColumns: "minmax(0,1fr) minmax(0,2.4fr) minmax(0,1fr)",
          gap: 40,
          alignItems: "center",
        }}
      >
        <div
          data-reveal=""
          style={{
            aspectRatio: "2/3",
            borderRadius: "50%",
            overflow: "hidden",
            background: "var(--surface)",
            alignSelf: "start",
          }}
        >
          <img
            src={IMG + "jean-francois-millet-gleaners-google-art-project-2.jpg"}
            alt="Millet's The Gleaners: three women gathering wheat in a field"
            style={cover("30% 60%")}
          />
        </div>
        <div data-reveal="" style={{ textAlign: "center" }}>
          <p style={{ ...eyebrow, margin: "0 0 24px" }}>Our mission</p>
          <h2
            id="mission-title"
            style={{ ...sectionH2, fontSize: "clamp(46px,6vw,96px)", textWrap: "balance" }}
          >
            Knowledge belongs to everyone.
          </h2>
          <p
            style={{
              margin: "30px auto 0",
              maxWidth: 640,
              fontFamily: SERIF,
              fontStyle: "italic",
              fontSize: "clamp(26px,2.6vw,38px)",
              lineHeight: 1.25,
              color: "var(--fg)",
            }}
          >
            A professor isn&apos;t more, a fisherman isn&apos;t less.
          </p>
          <div
            aria-hidden="true"
            style={{ margin: "34px auto 0", fontFamily: SERIF, fontSize: 56, lineHeight: 0.5, color: "var(--accent-text)" }}
          >
            ~
          </div>
        </div>
        <div
          data-reveal=""
          style={{ aspectRatio: "2/3", borderRadius: "50%", overflow: "hidden", background: "var(--surface)", alignSelf: "end" }}
        >
          <img
            src={IMG + "johannes-vermeer-the-astronomer-1668.jpg"}
            alt="Vermeer's The Astronomer: a scholar touching a celestial globe"
            style={cover("45% 40%")}
          />
        </div>
      </section>

      {/* Popular topics */}
      <section
        id="topics"
        aria-labelledby="popular-title"
        style={{ padding: "110px 0", borderTop: borderTop18, scrollMarginTop: 20 }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "end",
            gap: 24,
            marginBottom: 56,
          }}
        >
          <div>
            <p style={{ ...eyebrow, margin: "0 0 16px" }}>Most asked</p>
            <h2 id="popular-title" style={sectionH2}>
              Popular topics <span style={tilde}>~</span>
            </h2>
          </div>
          <Link href="/topics" className="hv-gap" style={arrowLink}>
            {`All ${topicItems.length} topics `}<span aria-hidden="true">→</span>
          </Link>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,250px),1fr))",
            gap: "48px 32px",
          }}
        >
          {POPULAR_TOPIC_CARDS.map((t, i) => (
            <TopicCard key={t.slug} topic={t} index={i} stat={statLines[t.slug]} />
          ))}
        </div>
      </section>

      {/* Who shares */}
      <section aria-labelledby="who-title" style={{ padding: "110px 0", borderTop: borderTop18 }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,380px),1fr))",
            gap: "32px 64px",
            alignItems: "end",
            marginBottom: 60,
          }}
        >
          <h2 id="who-title" data-reveal="" style={{ ...sectionH2, textWrap: "balance" }}>
            Who shares their knowledge <span style={tilde}>~</span>
          </h2>
          <p data-reveal="" style={{ ...bodyCopy, margin: 0 }}>
            Anyone with something to say. A viewpoint is weighed by its explanation, never by the title of the person
            who wrote it.
          </p>
        </div>
        <ul
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))",
            gap: "40px 24px",
          }}
        >
          {CONTRIBUTORS.map((c) => (
            <li data-reveal="" key={c.label} style={{ textAlign: "center" }}>
              <div
                style={{
                  width: "clamp(120px,12vw,170px)",
                  aspectRatio: "1",
                  margin: "0 auto",
                  borderRadius: "50%",
                  overflow: "hidden",
                  border: "1px solid rgb(var(--fg-rgb) / .25)",
                  padding: 6,
                }}
              >
                <img src={c.img} alt="" style={cover(c.pos, { borderRadius: "50%" })} />
              </div>
              <div
                style={{
                  marginTop: 14,
                  fontFamily: SERIF,
                  fontSize: 24,
                  letterSpacing: "-.01em",
                }}
              >
                {c.label}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* About the name */}
      <section
        id="name"
        aria-labelledby="name-title"
        style={{ padding: "110px 0", borderTop: borderTop18, scrollMarginTop: 20 }}
      >
        <div style={{ textAlign: "center", marginBottom: 72 }} data-reveal="">
          <p style={{ ...eyebrow, margin: "0 0 16px" }}>Two paintings, one idea</p>
          <h2 id="name-title" style={sectionH2}>
            About the name <span style={tilde}>~</span>
          </h2>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,440px),1fr))",
            gap: "72px 64px",
          }}
        >
          <NameArticle
            num="01"
            title="Babel"
            radius="999px 999px 0 0"
            img={IMG + "pieter-bruegel-the-elder-the-tower-of-babel-vienna-google-art-project-.jpg"}
            alt="The Tower of Babel by Bruegel, shown again in full width"
            normal="In the old story, people building a tower to the sky were split apart by different languages and could no longer understand each other. Knowledge is split the same way today, between experts and everyone else, between the city and the village. We bring it back together in one place."
            credit="Pieter Bruegel the Elder, The Tower of Babel, 1563"
          />
          <NameArticle
            num="02"
            title="Icarus"
            radius="50%"
            img={IMG + "pieter-bruegel-de-oude-de-val-van-icarus.jpg"}
            pos="60% 50%"
            alt="Landscape with the Fall of Icarus: a ploughman and a ship by the sea, with Icarus' legs splashing into the water"
            normal="Icarus flew toward the sun on wings of wax. For us the sun stands for the truth: bright, hard to reach, and worth reaching for. One person flying alone falls. Many people sharing what they know can get much closer. That is where our name comes from: Sunward means ‘toward the sun,’ reaching, like Icarus, for the truth."
            credit="After Pieter Bruegel the Elder, Landscape with the Fall of Icarus, c. 1560"
          />
        </div>
      </section>

      <SiteFooter />
      </div>
    </div>
  );
}

function NameArticle(props: {
  num: string;
  title: string;
  radius: string;
  img: string;
  pos?: string;
  alt: string;
  normal: string;
  credit: string;
}) {
  return (
    <article data-reveal="">
      <div style={{ aspectRatio: "5/4", borderRadius: props.radius, overflow: "hidden", background: "var(--surface)" }}>
        <img src={props.img} alt={props.alt} style={cover(props.pos)} />
      </div>
      <div style={{ display: "flex", gap: 20, marginTop: 30 }}>
        <span style={{ fontFamily: SERIF, fontSize: 34, lineHeight: 1, color: "var(--accent-text)" }}>{props.num}</span>
        <div>
          <h3 style={{ margin: 0, fontFamily: SERIF, fontWeight: 500, fontSize: 44, lineHeight: 1, color: "var(--fg)" }}>
            {props.title}
          </h3>
          <p style={nameP}>{props.normal}</p>
          <p style={{ margin: "14px 0 0", fontSize: 15, color: "var(--fg3)" }}>{props.credit}</p>
        </div>
      </div>
    </article>
  );
}
