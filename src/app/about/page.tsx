import Link from "next/link";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { AskIcon, ArrowUpRight, LightbulbIcon, PrismIcon } from "@/components/icons";
import { RevealOnScroll } from "@/components/home/RevealOnScroll";
import { CONTRIBUTORS } from "@/data/content";
import { SERIF, borderTop18, container, eyebrow, sectionH2, tilde } from "@/lib/styles";

/* eslint-disable @next/next/no-img-element -- plain <img> keeps the design's exact sizing and hover transforms */

export const metadata: Metadata = {
  title: "About · Sunward",
  description: "Why Sunward exists, where the name comes from, and how a question becomes a hard truth.",
};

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
const nameP: CSSProperties = { margin: "16px 0 0", fontSize: 20, color: "var(--fg2)", textWrap: "pretty" };
const howCard: CSSProperties = { display: "flex", flexDirection: "column", minHeight: 360, padding: 24, borderRadius: 20 };

const RULES = [
  { name: "Draft", rule: "Fewer than 30 people", why: "Too few voices to call anything. It shows how many more are needed." },
  { name: "Hard truth", rule: "90% or more of 30+ people back it", why: "Almost everyone, from every side, says it in their own words." },
  { name: "Popular belief", rule: "50% to 89% back it", why: "Most people, but not nearly all. Something important is still disputed." },
  { name: "Disputed", rule: "Fewer than half back it", why: "People are split. Read the reasons on each side." },
];

const HOW = [
  {
    title: "Ask or share",
    icon: <AskIcon />,
    tags: ["Your own words", "Any topic", "Your side"],
    body: "Ask a question the way you would ask a friend, or add what you know from your own life or work, and why.",
    link: "Share a viewpoint",
    href: "/share",
  },
  {
    title: "See every side",
    icon: <PrismIcon />,
    tags: ["Prism", "Brain Form", "3D maze", "Who says what"],
    body: "Every answer joins a side. Turn through them, read who wrote each one and why, and press “I agree” on the ones that ring true.",
    link: "Browse topics",
    href: "/topics",
  },
  {
    title: "Find the hard truth",
    icon: <LightbulbIcon />,
    tags: ["Key 0", "% agree", "Updates"],
    body: "The part all sides agree on is pulled out and shown at the top. Follow a topic and you get a message when its hard truth changes.",
    link: "See the feed",
    href: "/#feed",
  },
];

export default function AboutPage() {
  return (
    <div className="toi-home" style={{ minHeight: "100vh" }}>
      <RevealOnScroll />
      <div className="sw-force-dark" style={{ background: "#000" }}>
        <div style={container}>
          <SiteHeader shareHref="/share" />
        </div>
      </div>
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
            <p style={{ margin: "0 0 20px", fontSize: 15, color: "var(--fg2)" }}>{"// About Sunward · how it works"}</p>
            <h1
              id="how-title"
              style={{ margin: 0, fontFamily: SERIF, fontWeight: 400, fontSize: "clamp(52px,7vw,96px)", lineHeight: 0.92, letterSpacing: "-.035em" }}
            >
              Every side,
              <br />
              built together
            </h1>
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
            Photo of the sun: NASA / Solar Dynamics Observatory. The tower on the home page: Pieter Bruegel the Elder, The “Little”
            Tower of Babel, c. 1563 (Museum Boijmans Van Beuningen, Rotterdam), over Landscape with the Fall of Icarus, after
            Bruegel, c. 1560.
          </p>
        </div>
      </section>

      <div style={container}>
      {/* The rules for a hard truth */}
      <section id="rules" aria-labelledby="rules-title" style={{ padding: "100px 0", scrollMarginTop: 20 }}>
        <p style={{ ...eyebrow, margin: "0 0 16px" }}>No guesswork</p>
        <h2 id="rules-title" style={{ ...sectionH2, textWrap: "balance" }}>
          How a hard truth is decided <span style={tilde}>~</span>
        </h2>
        <p style={{ ...bodyCopy, maxWidth: 760, margin: "24px 0 0" }}>
          Every person gets one voice on a topic: their answer (does it say the hard truth, in their own words?) or, if they press
          I agree or I disagree, that vote. Disagreeing needs a reason, and everyone can read it.
        </p>
        <ol style={{ listStyle: "none", margin: "40px 0 0", padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,230px),1fr))", gap: 16 }}>
          {RULES.map((r) => (
            <li key={r.name} className="liquid-glass" style={{ padding: 24, borderRadius: 20 }}>
              <p style={{ margin: 0, fontFamily: SERIF, fontSize: 34, lineHeight: 1 }}>{r.name}</p>
              <p style={{ margin: "10px 0 0", fontSize: 17, fontWeight: 600 }}>{r.rule}</p>
              <p style={{ margin: "8px 0 0", fontSize: 16, color: "var(--fg2)" }}>{r.why}</p>
            </li>
          ))}
        </ol>
        <p style={{ ...bodyCopy, fontSize: 18, maxWidth: 760, margin: "28px 0 0" }}>
          A standing can change at any time: if support drops below 90%, a hard truth becomes a popular belief again, and everyone
          who follows the topic is told. Each hard truth shows how long it has held, so the ones that have stood for years without
          losing support are easy to spot.
        </p>
      </section>

      {/* Mission */}
      <section
        id="mission"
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
            alt="Bruegel’s Tower of Babel (Vienna): a huge tower of arches rising over a harbour town, with the king and stonemasons in front"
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
