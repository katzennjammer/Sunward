"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type CSSProperties } from "react";
import type { ClaimKind } from "@/data/topics/types";
import { CLAIM_LABELS, MIN_ANSWERS } from "@/data/topics/types";
import { ClaimBadge } from "@/components/explore/claims";
import { accentBtn, linkBtn, pillBtn } from "@/components/explore/panels";
import { useStored } from "@/lib/useStored";
import { HEADER_SERIF, SERIF, eyebrow, sectionH2, tilde } from "@/lib/styles";

export type GameTopic = {
  slug: string;
  title: string;
  hardTruth: string;
  key0: string;
  agreePct: number;
  total: number;
  groups: { name: string; pct: number; claim: ClaimKind }[];
};

type Result = { guess: number; big: number; label: ClaimKind };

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

/** Up to 3 suns for being close on the agreement guess. */
const guessSuns = (guess: number, actual: number) => {
  const d = Math.abs(guess - actual);
  return d <= 3 ? 3 : d <= 8 ? 2 : d <= 15 ? 1 : 0;
};

const Suns = ({ n, of = 5, size = 28 }: { n: number; of?: number; size?: number }) => (
  <span aria-label={`${n} of ${of} suns`} style={{ fontSize: size, letterSpacing: ".08em", whiteSpace: "nowrap" }}>
    {Array.from({ length: of }, (_, i) => (
      <span key={i} aria-hidden="true" style={{ color: i < n ? "var(--accent)" : "rgb(var(--fg-rgb) / .3)" }}>
        {i < n ? "☀" : "○"}
      </span>
    ))}
  </span>
);

const card: CSSProperties = {
  marginTop: 32,
  padding: "clamp(22px,4vw,40px)",
  background: "var(--surface)",
  border: "1px solid rgb(var(--fg-rgb) / .18)",
  borderRadius: 28,
  maxWidth: 820,
};
const qTitle: CSSProperties = { margin: 0, fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: "clamp(24px,3vw,32px)", lineHeight: 1.15 };
const choice = (on: boolean, right?: boolean | null): CSSProperties => ({
  width: "100%",
  textAlign: "left",
  font: "inherit",
  fontSize: 17,
  color: "var(--fg)",
  background: right ? "rgb(255 122 77 / .16)" : on ? "rgb(var(--fg-rgb) / .08)" : "transparent",
  border: `1px solid ${right ? "var(--accent)" : on ? "rgb(var(--fg-rgb) / .5)" : "rgb(var(--fg-rgb) / .2)"}`,
  borderRadius: 14,
  padding: "11px 14px",
  cursor: "pointer",
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
});

/**
 * "Guess the hard truth": one topic a day, three quick questions, then a
 * shareable result. Today's result is remembered on this device; no streaks.
 */
export function GuessGame({ topics, soon }: { topics: GameTopic[]; soon: { slug: string; title: string; answers: number }[] }) {
  // The day is only known in the browser (and in the visitor's time zone), so render it after hydration.
  const day = useSyncExternalStore(
    () => () => {},
    localDay,
    () => null,
  );
  const [practice, setPractice] = useState(0);
  const [stored, setStored] = useStored(day === null ? "sunward-game-pending" : `sunward-game-${day}`);

  if (topics.length === 0) return <GameLocked soon={soon} />;

  if (day === null) {
    return (
      <section style={{ padding: "64px 0 100px" }}>
        <p style={{ color: "var(--fg3)" }}>Loading today&apos;s topic…</p>
      </section>
    );
  }

  const order = [...topics].sort((a, b) => hash(a.slug) - hash(b.slug));
  const topic = order[(day + practice) % order.length];
  const labelGroup = hash(`${day + practice}-${topic.slug}`) % topic.groups.length;
  const number = day - LAUNCH_DAY + 1;
  let saved: Result | null = null;
  if (!practice && stored) {
    try {
      saved = JSON.parse(stored) as Result;
    } catch {}
  }

  return (
    <section aria-labelledby="game-title" style={{ padding: "56px 0 100px" }}>
      <p style={{ ...eyebrow, margin: "0 0 14px" }}>{practice ? "Practice round" : `Daily game · #${number}`}</p>
      <h1 id="game-title" style={sectionH2}>
        Guess the hard truth <span style={tilde}>~</span>
      </h1>
      <p style={{ margin: "18px 0 0", maxWidth: 640, fontSize: 19, color: "var(--fg2)" }}>
        One topic a day, three quick questions, then the real answers. Based on {topic.total.toLocaleString("en-US")} answers from real people.
      </p>
      <Round
        key={`${day}-${practice}`}
        topic={topic}
        labelGroup={labelGroup}
        number={number}
        practice={practice > 0}
        saved={saved}
        onDone={(r) => !practice && setStored(JSON.stringify(r))}
        onPractice={() => setPractice((p) => p + 1)}
      />
    </section>
  );
}

/** Before any topic has enough answers to measure, there is nothing fair to guess. */
function GameLocked({ soon }: { soon: { slug: string; title: string; answers: number }[] }) {
  return (
    <section aria-labelledby="game-title" style={{ padding: "56px 0 100px" }}>
      <p style={{ ...eyebrow, margin: "0 0 14px" }}>Daily game</p>
      <h1 id="game-title" style={sectionH2}>
        Guess the hard truth <span style={tilde}>~</span>
      </h1>
      <div className="liquid-glass" style={{ ...card, background: undefined, border: 0 }}>
        <p style={{ margin: 0, fontSize: 20, color: "var(--fg)" }}>
          {`The game opens once a topic has ${MIN_ANSWERS} answers, so there’s a real number to guess.`}
        </p>
        {soon.length > 0 && (
          <>
            <p style={{ margin: "18px 0 10px", fontSize: 15, color: "var(--fg3)" }}>Closest to opening. Add your answer to help:</p>
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 12 }}>
              {soon.map((t) => (
                <li key={t.slug}>
                  <Link href={`/topic/${t.slug}`} style={{ fontSize: 18, fontWeight: 600, color: "var(--fg)" }}>
                    {t.title}
                  </Link>
                  <div
                    role="progressbar"
                    aria-label={`${t.title}: answers so far`}
                    aria-valuemin={0}
                    aria-valuemax={MIN_ANSWERS}
                    aria-valuenow={t.answers}
                    style={{ marginTop: 6, height: 6, borderRadius: 3, background: "rgb(var(--fg-rgb) / .14)", overflow: "hidden" }}
                  >
                    <div style={{ width: `${(t.answers / MIN_ANSWERS) * 100}%`, height: "100%", background: "var(--fg)" }} />
                  </div>
                  <span style={{ fontSize: 14, color: "var(--fg3)" }}>{`${t.answers} of ${MIN_ANSWERS} answers`}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}

function Round({
  topic,
  labelGroup,
  number,
  practice,
  saved,
  onDone,
  onPractice,
}: {
  topic: GameTopic;
  labelGroup: number;
  number: number;
  practice: boolean;
  saved: Result | null;
  onDone: (r: Result) => void;
  onPractice: () => void;
}) {
  const [step, setStep] = useState(saved ? 3 : 0);
  const [guess, setGuess] = useState(saved?.guess ?? 50);
  const [locked, setLocked] = useState(!!saved);
  const [big, setBig] = useState<number | null>(saved?.big ?? null);
  const [label, setLabel] = useState<ClaimKind | null>(saved?.label ?? null);
  const [shareNote, setShareNote] = useState("");

  const biggest = topic.groups.reduce((bi, g, i, arr) => (g.pct > arr[bi].pct ? i : bi), 0);
  const lg = topic.groups[labelGroup];
  const s1 = guessSuns(guess, topic.agreePct);
  const s2 = big === biggest ? 1 : 0;
  const s3 = label === lg.claim ? 1 : 0;
  const score = s1 + s2 + s3;

  const share = async () => {
    const suns = "☀".repeat(score) + "○".repeat(5 - score);
    const text = `Sunward${practice ? " practice" : ` #${number}`} ${suns}\n“${topic.title}”\nI guessed ${guess}% · it was ${topic.agreePct}%\n${window.location.origin}/play`;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setShareNote("Copied! Paste it anywhere.");
    } catch {
      setShareNote("Couldn't copy automatically. Select the text below.");
    }
  };

  return (
    <div style={card}>
      {/* Round 1 */}
      <p style={{ ...eyebrow, fontSize: 12, margin: "0 0 8px" }}>1 · Today&apos;s topic: {topic.title}</p>
      <blockquote style={{ margin: 0, fontFamily: SERIF, fontSize: "clamp(22px,2.6vw,30px)", lineHeight: 1.25 }}>“{topic.hardTruth}”</blockquote>
      <h2 style={{ ...qTitle, marginTop: 20 }}>How many people agree with this?</h2>
      <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 14, flexWrap: "wrap" }}>
        <span style={{ fontFamily: HEADER_SERIF, fontSize: 52, lineHeight: 1, color: "var(--accent-text)", minWidth: 110 }}>{guess}%</span>
        <input
          type="range"
          min={0}
          max={100}
          value={guess}
          disabled={locked}
          onChange={(e) => setGuess(Number(e.target.value))}
          aria-label="Your guess, in percent"
          style={{ flex: "1 1 220px", accentColor: "#ff7a4d" }}
        />
      </div>
      {!locked ? (
        <button type="button" className="hv-accent-bg" style={{ ...accentBtn, marginTop: 16 }} onClick={() => setLocked(true)}>
          Lock in my guess
        </button>
      ) : (
        <div role="status" style={{ marginTop: 16 }}>
          <div style={{ position: "relative", height: 14, borderRadius: 999, background: "rgb(var(--fg-rgb) / .12)" }}>
            <div style={{ width: `${topic.agreePct}%`, height: "100%", borderRadius: 999, background: "#e0392b" }} />
            <span
              aria-hidden="true"
              title="Your guess"
              style={{ position: "absolute", top: -5, left: `calc(${guess}% - 2px)`, width: 4, height: 24, borderRadius: 2, background: "var(--fg)" }}
            />
          </div>
          <p style={{ margin: "10px 0 0", fontSize: 18 }}>
            It&apos;s <strong>{topic.agreePct}%</strong>: that many answers mention “{topic.key0}”. You were {Math.abs(guess - topic.agreePct)} points off.{" "}
            <Suns n={s1} of={3} size={20} />
          </p>
          {step === 0 && (
            <button type="button" style={{ ...pillBtn, marginTop: 14 }} onClick={() => setStep(1)}>
              Next question →
            </button>
          )}
        </div>
      )}

      {/* Round 2 */}
      {step >= 1 && (
        <div style={{ marginTop: 32, paddingTop: 24, borderTop: "1px solid rgb(var(--fg-rgb) / .15)" }}>
          <p style={{ ...eyebrow, fontSize: 12, margin: "0 0 8px" }}>2 · The crowd</p>
          <h2 style={qTitle}>Which group is the biggest?</h2>
          <ul style={{ listStyle: "none", margin: "14px 0 0", padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,240px),1fr))", gap: 8 }}>
            {topic.groups.map((g, i) => (
              <li key={g.name}>
                <button
                  type="button"
                  disabled={big !== null}
                  aria-pressed={big === i}
                  onClick={() => setBig(i)}
                  style={choice(big === i, big !== null ? i === biggest : null)}
                >
                  <span>{g.name}</span>
                  {big !== null && <span style={{ color: "var(--fg3)" }}>{g.pct}%</span>}
                </button>
              </li>
            ))}
          </ul>
          {big !== null && (
            <p role="status" style={{ margin: "12px 0 0", fontSize: 18 }}>
              {big === biggest ? "Right! " : `It's “${topic.groups[biggest].name}”. `}
              <Suns n={s2} of={1} size={20} />
            </p>
          )}
          {big !== null && step === 1 && (
            <button type="button" style={{ ...pillBtn, marginTop: 14 }} onClick={() => setStep(2)}>
              Last question →
            </button>
          )}
        </div>
      )}

      {/* Round 3 */}
      {step >= 2 && (
        <div style={{ marginTop: 32, paddingTop: 24, borderTop: "1px solid rgb(var(--fg-rgb) / .15)" }}>
          <p style={{ ...eyebrow, fontSize: 12, margin: "0 0 8px" }}>3 · The evidence</p>
          <h2 style={qTitle}>{`How is “${lg.name}” labelled?`}</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
            {(Object.keys(CLAIM_LABELS) as ClaimKind[]).map((k) => (
              <button
                key={k}
                type="button"
                disabled={label !== null}
                aria-pressed={label === k}
                aria-label={CLAIM_LABELS[k].label}
                onClick={() => {
                  setLabel(k);
                  if (!practice) onDone({ guess, big: big ?? -1, label: k });
                  setStep(3);
                }}
                style={{
                  ...choice(label === k, label !== null ? k === lg.claim : null),
                  width: "auto",
                  display: "inline-flex",
                  alignItems: "center",
                }}
              >
                <ClaimBadge kind={k} />
              </button>
            ))}
          </div>
          {label !== null && (
            <p role="status" style={{ margin: "12px 0 0", fontSize: 18 }}>
              {label === lg.claim ? "Right! " : `It's “${CLAIM_LABELS[lg.claim].label}”. `}
              {CLAIM_LABELS[lg.claim].explain} <Suns n={s3} of={1} size={20} />
            </p>
          )}
        </div>
      )}

      {/* Result */}
      {step >= 3 && label !== null && (
        <div style={{ marginTop: 32, paddingTop: 24, borderTop: "1px solid rgb(var(--fg-rgb) / .15)" }}>
          <p style={{ ...eyebrow, fontSize: 12, margin: "0 0 8px" }}>{practice ? "Practice result" : `Your result · #${number}`}</p>
          <Suns n={score} size={40} />
          <p style={{ margin: "6px 0 0", fontSize: 19 }}>
            {score === 5 ? "Perfect. You read the crowd like a book." : score >= 3 ? "Nicely done." : "The crowd surprised you today."}
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 18px", marginTop: 18 }}>
            <button type="button" className="hv-accent-bg" style={accentBtn} onClick={share}>
              Share result
            </button>
            <Link href={`/topic/${topic.slug}`} style={{ fontWeight: 700, fontSize: 17 }}>
              See the full topic →
            </Link>
          </div>
          {shareNote && (
            <p role="status" style={{ margin: "10px 0 0", fontSize: 15, color: "var(--fg2)" }}>
              {shareNote}
            </p>
          )}
          <p style={{ margin: "20px 0 0", fontSize: 16, color: "var(--fg3)" }}>
            {practice ? "Practice rounds aren't saved." : "A new topic arrives tomorrow."}{" "}
            <button type="button" style={{ ...linkBtn, fontSize: 16 }} onClick={onPractice}>
              Play another topic (practice)
            </button>
          </p>
        </div>
      )}
    </div>
  );
}
