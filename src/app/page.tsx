import Link from "next/link";
import type { CSSProperties } from "react";
import { PageShell } from "@/components/PageShell";
import { SimpleText } from "@/components/PrefsProvider";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SignInModal } from "@/components/SignInModal";
import { TopicCard, TopicRow } from "@/components/TopicCard";
import { HeroSearch } from "@/components/home/HeroSearch";
import { RevealOnScroll } from "@/components/home/RevealOnScroll";
import {
  CONTRIBUTORS,
  FEATURED_TOPIC,
  POPULAR_QUESTION_SLUGS,
  POPULAR_TOPIC_CARDS,
  SITE_STATS,
  TOTAL_TOPICS,
  getTopicSummary,
  topicHref,
} from "@/data/content";
import { Marked } from "@/lib/marked";
import { SERIF, borderTop18, eyebrow, markStyle, sectionH2, tilde } from "@/lib/styles";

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
const bodyCopy: CSSProperties = { fontSize: 21, color: "#e4e1d6", textWrap: "pretty" };
const dlRow: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(150px,200px) 1fr",
  gap: 16,
  padding: "18px 0",
  borderTop: "1px solid rgba(243,238,226,.2)",
};
const dt: CSSProperties = { ...eyebrow, letterSpacing: ".14em", paddingTop: 3 };
const dd: CSSProperties = { margin: 0, fontSize: 20 };
const arrowLink: CSSProperties = { display: "inline-flex", gap: 12, fontSize: 20, fontWeight: 700 };
const stepCard: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 16,
  padding: "32px 28px",
  border: "1px solid rgba(243,238,226,.22)",
  borderRadius: 24,
  background: "rgba(243,238,226,.03)",
};
const stepH3: CSSProperties = {
  margin: 0,
  fontFamily: SERIF,
  fontWeight: 500,
  fontSize: 34,
  lineHeight: 1.05,
  color: "#ff7a4d",
};
const stepP: CSSProperties = { margin: 0, fontSize: 19, color: "#e4e1d6" };
const stepLink: CSSProperties = { marginTop: "auto", display: "inline-flex", gap: 10, fontWeight: 700 };
const nameP: CSSProperties = { margin: "16px 0 0", fontSize: 20, color: "#e4e1d6", textWrap: "pretty" };

const STEPS = [
  {
    title: "Search a topic",
    normal: "Ask your question in your own words, the way you would ask a friend.",
    simple: "Type your question.",
    link: "Start searching",
    href: "#hero-title",
  },
  {
    title: "See every side",
    normal: "Turn through each viewpoint and read who wrote it and why they believe it.",
    simple: "Read what different people think, and why.",
    link: "See an example",
    href: topicHref(FEATURED_TOPIC.slug),
  },
  {
    title: "Find the hard truth",
    normal: "The part all sides agree on is pulled out and shown at the top, with the shared keyword marked.",
    simple: "See the part that everyone agrees on.",
    link: "Read a hard truth",
    href: topicHref(FEATURED_TOPIC.slug),
  },
  {
    title: "Share your viewpoint",
    normal: "Add what you know from your own life or work. Your side sits next to everyone else's.",
    simple: "Tell us what you know.",
    link: "Share a viewpoint",
    href: "/share",
    highlight: true,
  },
];

export default function HomePage() {
  const featured = FEATURED_TOPIC;
  const featuredMark = markStyle(6, 6);

  return (
    <PageShell className="toi-home" overlay={<SignInModal variant="home" />}>
      <RevealOnScroll />
      <SiteHeader signIn="button" shareHref="/share" />

      {/* Hero */}
      <section
        aria-labelledby="hero-title"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,460px),1fr))",
          gap: 56,
          alignItems: "center",
          padding: "72px 0 56px",
        }}
      >
        <div data-reveal="">
          <p style={{ ...eyebrow, margin: "0 0 22px" }}>A knowledge commons · open to all</p>
          <h1
            id="hero-title"
            style={{
              margin: 0,
              fontFamily: SERIF,
              fontWeight: 500,
              fontSize: "clamp(60px,8.4vw,128px)",
              lineHeight: 0.92,
              letterSpacing: "-.03em",
              color: "#ff7a4d",
              textWrap: "balance",
            }}
          >
            Everyone knows something <span style={tilde}>~</span>
          </h1>
          <SimpleText
            normal={
              <p style={{ ...bodyCopy, margin: "28px 0 0", maxWidth: 560 }}>
                Students, grandparents, farmers, fishermen and professors explain what they know. We put every side
                next to the others and show you where they agree.
              </p>
            }
            simple={
              <p style={{ ...bodyCopy, margin: "28px 0 0", maxWidth: 560 }}>
                Lots of people tell us what they know. We show all their answers together. Then we show you the part
                they all agree on.
              </p>
            }
          />
          <HeroSearch />
        </div>

        <figure data-reveal="" style={{ margin: 0, justifySelf: "center", width: "100%", maxWidth: 520 }}>
          <div style={{ padding: 14, border: "1px solid rgba(255,122,77,.6)", borderRadius: "50%" }}>
            <div style={{ aspectRatio: "4/5", borderRadius: "50%", overflow: "hidden", background: "#24362b" }}>
              <img
                src={IMG + "pieter-bruegel-the-elder-the-tower-of-babel-vienna-google-art-project-.jpg"}
                alt="Pieter Bruegel's painting The Tower of Babel: a vast unfinished spiral tower rising above a harbour town"
                className="hv-zoom-5"
                style={cover("56% 50%", { transition: "transform 1.6s ease" })}
              />
            </div>
          </div>
          <figcaption
            style={{
              marginTop: 16,
              display: "flex",
              justifyContent: "space-between",
              gap: 16,
              fontSize: 15,
              color: "#c9cdbf",
            }}
          >
            <span style={{ letterSpacing: ".14em", textTransform: "uppercase", fontWeight: 700 }}>
              The Tower of Babel
            </span>
            <span>Pieter Bruegel the Elder, 1563</span>
          </figcaption>
        </figure>
      </section>

      {/* Popular questions */}
      <section
        aria-label="Popular questions right now"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,260px),1fr))",
          gap: "0 40px",
          paddingBottom: 40,
        }}
      >
        {POPULAR_QUESTION_SLUGS.map((slug) => (
          <TopicRow key={slug} slug={slug} title={getTopicSummary(slug)!.title} />
        ))}
      </section>

      {/* Numbers */}
      <section
        aria-label="In numbers"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,220px),1fr))",
          gap: 32,
          padding: "48px 0 110px",
          borderTop: borderTop18,
        }}
      >
        {SITE_STATS.map((s) => (
          <div data-reveal="" key={s.label}>
            <div style={{ fontFamily: SERIF, fontSize: "clamp(56px,6vw,84px)", lineHeight: 1, color: "#ff7a4d" }}>
              {s.value}
            </div>
            <div style={{ marginTop: 10, fontSize: 19, color: "#e4e1d6" }}>{s.label}</div>
          </div>
        ))}
      </section>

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
            style={{ aspectRatio: "3/4", borderRadius: "999px 999px 0 0", overflow: "hidden", background: "#24362b" }}
          >
            <img
              src={IMG + "johannes-vermeer-het-melkmeisje-google-art-project.jpg"}
              alt="Vermeer's The Milkmaid: a woman pouring milk at a table with bread"
              className="hv-zoom-5"
              style={cover("50% 40%", { transition: "transform 1.6s ease" })}
            />
          </div>
          <p style={{ margin: "14px 0 0", fontSize: 15, color: "#c9cdbf" }}>Johannes Vermeer, The Milkmaid, c. 1658</p>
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
          <div
            style={{
              marginTop: 32,
              padding: "28px 30px",
              background: "rgba(243,238,226,.06)",
              border: "1px solid rgba(255,122,77,.45)",
              borderRadius: 20,
            }}
          >
            <p style={{ ...eyebrow, margin: "0 0 10px", color: "#ff7a4d" }}>The hard truth</p>
            <SimpleText
              normal={
                <p style={{ margin: 0, fontSize: 25, lineHeight: 1.4, textWrap: "pretty" }}>
                  <Marked text={featured.hardTruth.normal} markStyle={featuredMark} />
                </p>
              }
              simple={
                <p style={{ margin: 0, fontSize: 25, lineHeight: 1.4, textWrap: "pretty" }}>
                  <Marked text={featured.hardTruth.simple} markStyle={featuredMark} />
                </p>
              }
            />
          </div>
          <dl style={{ margin: "32px 0 0" }}>
            <div style={dlRow}>
              <dt style={dt}>Viewpoints</dt>
              <dd style={dd}>{featured.viewpoints}</dd>
            </div>
            <div style={dlRow}>
              <dt style={dt}>Shared by</dt>
              <dd style={dd}>{featured.featured.sharedBy}</dd>
            </div>
            <div style={{ ...dlRow, borderBottom: "1px solid rgba(243,238,226,.2)" }}>
              <dt style={dt}>Key 0</dt>
              <dd style={dd}>
                <span style={{ color: "#ff7a4d", fontWeight: 700 }}>{featured.featured.keyWord}</span> · the word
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
            background: "#24362b",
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
              color: "#f3eee2",
            }}
          >
            A professor isn&apos;t more, a fisherman isn&apos;t less.
          </p>
          <div
            aria-hidden="true"
            style={{ margin: "34px auto 0", fontFamily: SERIF, fontSize: 56, lineHeight: 0.5, color: "#ff7a4d" }}
          >
            ~
          </div>
        </div>
        <div
          data-reveal=""
          style={{ aspectRatio: "2/3", borderRadius: "50%", overflow: "hidden", background: "#24362b", alignSelf: "end" }}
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
          <a href="#topics" style={arrowLink}>
            {`All ${TOTAL_TOPICS} topics `}<span aria-hidden="true">→</span>
          </a>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,250px),1fr))",
            gap: "48px 32px",
          }}
        >
          {POPULAR_TOPIC_CARDS.map((t, i) => (
            <TopicCard key={t.slug} topic={t} index={i} />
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
          <SimpleText
            normal={
              <p data-reveal="" style={{ ...bodyCopy, margin: 0 }}>
                Anyone with something to say. A viewpoint is weighed by its explanation, never by the title of the
                person who wrote it.
              </p>
            }
            simple={
              <p style={{ ...bodyCopy, margin: 0 }}>
                Anyone can share. What matters is how well you explain, not who you are.
              </p>
            }
          />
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
                  border: "1px solid rgba(255,122,77,.6)",
                  padding: 6,
                }}
              >
                <img src={c.img} alt="" style={cover(c.pos, { borderRadius: "50%" })} />
              </div>
              <div
                style={{
                  marginTop: 16,
                  fontSize: 15,
                  fontWeight: 700,
                  letterSpacing: ".16em",
                  textTransform: "uppercase",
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
            simple="In an old story, people building a tall tower started to speak different languages. They could not understand each other anymore. We want to bring what people know back together."
            credit="Pieter Bruegel the Elder, The Tower of Babel, 1563"
          />
          <NameArticle
            num="02"
            title="Icarus"
            radius="50%"
            img={IMG + "pieter-bruegel-de-oude-de-val-van-icarus.jpg"}
            pos="60% 50%"
            alt="Landscape with the Fall of Icarus: a ploughman and a ship by the sea, with Icarus' legs splashing into the water"
            normal="Icarus flew toward the sun on wings of wax. For us the sun stands for the truth: bright, hard to reach, and worth reaching for. One person flying alone falls. Many people sharing what they know can get much closer."
            simple="Icarus tried to fly up to the sun. For us, the sun means the truth. It is hard to reach alone, but easier when many people help."
            credit="After Pieter Bruegel the Elder, Landscape with the Fall of Icarus, c. 1560"
          />
        </div>
      </section>

      {/* How it works */}
      <section
        id="how"
        aria-labelledby="how-title"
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
            <p style={{ ...eyebrow, margin: "0 0 16px" }}>Four steps</p>
            <h2 id="how-title" style={sectionH2}>
              How it works <span style={tilde}>~</span>
            </h2>
          </div>
        </div>
        <ol
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,250px),1fr))",
            gap: 24,
          }}
        >
          {STEPS.map((s, i) => {
            const LinkTag = s.href.startsWith("#") ? "a" : Link;
            return (
              <li
                data-reveal=""
                key={s.title}
                style={
                  s.highlight
                    ? { ...stepCard, border: "1px solid rgba(255,122,77,.55)", background: "rgba(255,122,77,.08)" }
                    : stepCard
                }
              >
                <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: ".16em", color: "#c9cdbf" }}>
                  {`STEP ${String(i + 1).padStart(2, "0")}`}
                </span>
                <h3 style={stepH3}>{s.title}</h3>
                <SimpleText normal={<p style={stepP}>{s.normal}</p>} simple={<p style={stepP}>{s.simple}</p>} />
                <LinkTag href={s.href} style={stepLink}>
                  {s.link} <span aria-hidden="true">→</span>
                </LinkTag>
              </li>
            );
          })}
        </ol>
      </section>

      <SiteFooter />
    </PageShell>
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
  simple: string;
  credit: string;
}) {
  return (
    <article data-reveal="">
      <div style={{ aspectRatio: "5/4", borderRadius: props.radius, overflow: "hidden", background: "#24362b" }}>
        <img src={props.img} alt={props.alt} style={cover(props.pos)} />
      </div>
      <div style={{ display: "flex", gap: 20, marginTop: 30 }}>
        <span style={{ fontFamily: SERIF, fontSize: 34, lineHeight: 1, color: "#ff7a4d" }}>{props.num}</span>
        <div>
          <h3 style={{ margin: 0, fontFamily: SERIF, fontWeight: 500, fontSize: 44, lineHeight: 1, color: "#f3eee2" }}>
            {props.title}
          </h3>
          <SimpleText normal={<p style={nameP}>{props.normal}</p>} simple={<p style={nameP}>{props.simple}</p>} />
          <p style={{ margin: "14px 0 0", fontSize: 15, color: "#c9cdbf" }}>{props.credit}</p>
        </div>
      </div>
    </article>
  );
}
