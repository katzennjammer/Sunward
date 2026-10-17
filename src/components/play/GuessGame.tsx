"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { CLAIM_LABELS, TRUTH_STATUS, type ClaimKind, type TruthStatus } from "@/data/topics/types";
import { ClaimBadge, TruthBadge } from "@/components/explore/claims";
import { accentBtn, linkBtn, pillBtn } from "@/components/explore/panels";
import { useStored } from "@/lib/useStored";
import { HEADER_SERIF, SERIF, eyebrow, sectionH2, tilde } from "@/lib/styles";
import { Drawing } from "@/components/art/Drawing";
import { Pen, type PersonOpts } from "@/components/art/pen";

export type GameClaim = { name: string; summary: string; claim: ClaimKind; note: string };
export type GameTopic = {
  slug: string;
  title: string;
  hardTruth: string;
  status: TruthStatus;
  people: number;
  backing: number;
  /** The sides: what different people say (one is backed by evidence, the others are confusions). */
  claims: GameClaim[];
};

type Result = { picked: string; right: boolean };

const DAY = 86_400_000;
/** Game #1 is the first day of October 2026. */
const LAUNCH_DAY = Math.floor(Date.UTC(2026, 9, 1) / DAY);

/** The visitor's local calendar day as a number (changes at their midnight). */
const localDay = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / DAY);

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** One claim backed by evidence plus up to three confusions, in a shuffled (but stable for the day) order. */
function optionsFor(t: GameTopic, seed: string): GameClaim[] {
  const byHash = (a: GameClaim, b: GameClaim) => hash(seed + a.name) - hash(seed + b.name);
  const truths = t.claims.filter((c) => c.claim === "hard-truth").sort(byHash);
  const myths = t.claims.filter((c) => c.claim !== "hard-truth").sort(byHash);
  return [truths[0], ...myths.slice(0, 3)].sort(byHash);
}

/** Topics that can be played: at least one claim backed by evidence and one confusion. */
export const playable = (t: GameTopic) => t.claims.some((c) => c.claim === "hard-truth") && t.claims.some((c) => c.claim !== "hard-truth");

/**
 * "Spot the hard truth": one confusing question a day. People hear all of
 * these; pick the one you think is true, then see which ones the evidence
 * backs, the hard truth, and how many people agree. Today's result is
 * remembered on this device.
 */
export function GuessGame({ topics }: { topics: GameTopic[] }) {
  // The day is only known in the browser (and in the visitor's time zone), so render it after hydration.
  const day = useSyncExternalStore(
    () => () => {},
    localDay,
    () => null,
  );
  const [practice, setPractice] = useState(0);
  const [stored, setStored] = useStored(day === null ? "sunward-spot-pending" : `sunward-spot-${day}`);
  const list = topics.filter(playable);

  if (!list.length) {
    return (
      <section style={{ padding: "64px 0 100px" }}>
        <h1 style={sectionH2}>
          Spot the hard truth <span style={tilde}>~</span>
        </h1>
        <p style={{ marginTop: 20, fontSize: 19, color: "var(--fg2)" }}>The game opens once there are topics to play. Check back soon.</p>
      </section>
    );
  }
  if (day === null) {
    return (
      <section style={{ padding: "64px 0 100px" }}>
        <p style={{ color: "var(--fg3)" }}>Loading today&apos;s question…</p>
      </section>
    );
  }

  const order = [...list].sort((a, b) => hash(a.slug) - hash(b.slug));
  const topic = order[(day + practice) % order.length];
  const number = day - LAUNCH_DAY + 1;
  let saved: Result | null = null;
  if (!practice && stored) {
    try {
      saved = JSON.parse(stored) as Result;
    } catch {}
  }

  return (
    <section aria-labelledby="game-title" style={{ padding: "48px 0 100px" }}>
      <header className="sw-game-head">
        <p style={{ ...eyebrow, margin: 0 }}>{practice ? "Practice round" : `Daily game · #${number}`}</p>
        <h1 id="game-title" className="sw-game-title">
          Spot the hard truth <span style={tilde}>~</span>
        </h1>
        <p className="sw-game-lede">Four people, four things you&apos;ve heard. Only one is backed by the evidence. Who&apos;s right?</p>
      </header>
      <Round
        key={`${day}-${practice}`}
        topic={topic}
        options={optionsFor(topic, `${day + practice}`)}
        number={number}
        practice={practice > 0}
        saved={saved}
        onDone={(r) => !practice && setStored(JSON.stringify(r))}
        onPractice={() => setPractice((p) => p + 1)}
      />
    </section>
  );
}

/** How each of the four speakers looks (the order changes with the topic). */
const LOOKS: PersonOpts[] = [{ hat: "cap" }, { glasses: true }, { hat: "bun" }, { hat: "brim" }, { holds: "book" }, { glasses: true, hat: "bun" }];

/** A speaker under their bubble; after the reveal the one telling the truth cheers under a little sun. */
function Speaker({ look, cheer }: { look: PersonOpts; cheer: boolean }) {
  const p = new Pen();
  p.person(40, 112, { s: 2, dir: 0, ...look, arms: cheer ? "both" : look.arms });
  if (cheer) p.sun(40, 18, 7, 10, 1.6);
  return <Drawing pen={p} width={80} height={116} className="sw-say-person" />;
}

/** A small drawn sun for the result line. */
function SunMark() {
  const p = new Pen();
  p.sun(20, 20, 7, 12, 2);
  return <Drawing pen={p} width={40} height={40} style={{ display: "inline-block", width: 34, height: 34, verticalAlign: "-4px" }} />;
}

function Round({
  topic,
  options,
  number,
  practice,
  saved,
  onDone,
  onPractice,
}: {
  topic: GameTopic;
  options: GameClaim[];
  number: number;
  practice: boolean;
  saved: Result | null;
  onDone: (r: Result) => void;
  onPractice: () => void;
}) {
  const [picked, setPicked] = useState<string | null>(saved?.picked ?? null);
  const [copied, setCopied] = useState(false);
  const done = picked !== null;
  const right = done && options.find((o) => o.name === picked)?.claim === "hard-truth";
  const pct = topic.people ? Math.round((topic.backing / topic.people) * 100) : 0;
  const lookAt = hash(topic.slug);

  const pick = (name: string) => {
    if (done) return;
    setPicked(name);
    onDone({ picked: name, right: options.find((o) => o.name === name)?.claim === "hard-truth" });
  };

  const share = async () => {
    const text = `Sunward${practice ? "" : ` #${number}`} ${right ? "☀" : "○"}\n“${topic.title}”\nI ${right ? "spotted" : "missed"} the hard truth among ${options.length} things people say. Can you?\n${window.location.origin}/play`;
    try {
      if (typeof navigator.share === "function") await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }
    } catch {}
  };

  return (
    <div style={{ marginTop: 36 }}>
      <p style={{ margin: 0, fontSize: 14, color: "var(--fg3)", textAlign: "center" }}>Today&apos;s question</p>
      <h2 className="sw-game-q">{topic.title}</h2>
      <ul className={`sw-say${done ? " is-done" : ""}`} aria-label="What people say">
        {options.map((o, i) => {
          const isPick = picked === o.name;
          const isTrue = o.claim === "hard-truth";
          return (
            <li key={o.name} className={`sw-say-item${done ? (isTrue ? " is-true" : " is-out") : ""}${isPick ? " is-pick" : ""}`}>
              <button type="button" className={`sw-say-bubble${done && isTrue ? " sw-inverse" : ""}`} onClick={() => pick(o.name)} disabled={done} aria-pressed={isPick}>
                {isPick && <span className="sw-say-tag">Your pick</span>}
                <span className="sw-say-text">{`“${o.summary}”`}</span>
                {done && (
                  <span className="sw-say-note">
                    <ClaimBadge kind={o.claim} style={{ fontSize: 11, padding: "3px 9px" }} />
                    {o.note}
                  </span>
                )}
              </button>
              <Speaker look={LOOKS[(lookAt + i) % LOOKS.length]} cheer={done && isTrue} />
            </li>
          );
        })}
      </ul>

      {done && (
        <div role="status" className="sw-game-result">
          <p style={{ margin: 0, fontFamily: SERIF, fontSize: "clamp(30px,3.4vw,42px)", lineHeight: 1.1 }}>
            {right ? (
              <>
                <SunMark /> You spotted it.
              </>
            ) : (
              `Not quite: that one is ${CLAIM_LABELS[options.find((o) => o.name === picked)!.claim].label.toLowerCase()}.`
            )}
          </p>
          <p style={{ margin: "22px 0 0", fontSize: 13, fontWeight: 700, letterSpacing: ".14em", textTransform: "uppercase", color: "var(--fg3)" }}>The hard truth</p>
          <p style={{ margin: "8px auto 0", maxWidth: 760, fontFamily: HEADER_SERIF, fontSize: "clamp(22px,2.4vw,30px)", lineHeight: 1.25 }}>{`“${topic.hardTruth}”`}</p>
          <p style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: 10, margin: "14px 0 0", fontSize: 15, color: "var(--fg2)" }}>
            <TruthBadge status={topic.status} style={{ fontSize: 11, padding: "3px 9px" }} />
            {topic.status === "draft" ? `Still collecting answers: ${topic.people} so far.` : `${pct}% of ${topic.people.toLocaleString("en-US")} people back it. ${TRUTH_STATUS[topic.status].explain}`}
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: 12, marginTop: 24 }}>
            <Link href={`/topic/${topic.slug}`} style={{ ...accentBtn, textDecoration: "none" }}>
              See every side →
            </Link>
            <button type="button" onClick={share} style={pillBtn}>
              {copied ? "Copied ✓" : "Share my result"}
            </button>
            <button type="button" onClick={onPractice} style={linkBtn}>
              Play another
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
