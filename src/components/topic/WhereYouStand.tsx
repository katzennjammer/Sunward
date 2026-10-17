"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { closestGroup, type AnswerStats } from "@/data/topics/stats";
import { MIN_ANSWERS, type TopicData } from "@/data/topics/types";
import { ClaimBadge } from "@/components/explore/claims";
import { accentBtn, fmt, linkBtn, pillBtn } from "@/components/explore/panels";
import { HEADER_SERIF, eyebrow } from "@/lib/styles";
import { useStored } from "@/lib/useStored";
import { usePrefs } from "@/components/PrefsProvider";
import { getSupabase } from "@/lib/supabase/client";
import { AnswerLink } from "@/components/AnswerLink";

/** What the visitor chose: their group, and whether key 0 matters to them (null = skipped). */
export type Stand = { g: number; key0: boolean | null };

export function parseStand(raw: string | null, groups: number): Stand | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Stand;
    return Number.isInteger(v.g) && v.g >= 0 && v.g < groups ? v : null;
  } catch {
    return null;
  }
}

export const standKey = (slug: string) => `sunward-stand-${slug}`;

const optionBtn = (on: boolean): CSSProperties => ({
  display: "grid",
  gap: 2,
  width: "100%",
  textAlign: "left",
  font: "inherit",
  color: "var(--fg)",
  background: on ? "rgb(var(--accent-rgb) / .12)" : "var(--surface)",
  border: `1px solid ${on ? "var(--accent)" : "rgb(var(--fg-rgb) / .2)"}`,
  borderRadius: 16,
  padding: "12px 14px",
  cursor: "pointer",
});

/**
 * "Where do you stand?": the visitor picks the group closest to their own view
 * (or describes it and we find the closest group), says whether the key 0 idea
 * matters to them, then sees where they land among everyone's answers.
 * Kept on this device, and privately in the account when signed in.
 */
export function WhereYouStand({
  topic,
  stats,
  onSeeSide,
  myAnswerGroup = null,
  bare = false,
}: {
  topic: TopicData;
  stats: AnswerStats;
  /** Show the visitor's group in the views below. */
  onSeeSide: (g: number) => void;
  /** The side of the visitor's own shared answer on this topic, if any. */
  myAnswerGroup?: number | null;
  /** Inside a fold that already says "Where do you stand?": no box of its own, and the heading only for screen readers. */
  bare?: boolean;
}) {
  const [raw, setRaw] = useStored(standKey(topic.slug));
  const stand = parseStand(raw, topic.groups.length);
  const { user } = usePrefs();

  // Signed in: bring a saved stand from the account to this device (if this device has none yet).
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase || !user || raw) return;
    let alive = true;
    supabase
      .from("stands")
      .select("group_index, key0")
      .eq("topic_slug", topic.slug)
      .maybeSingle()
      .then(({ data }) => {
        if (alive && data && data.group_index < topic.groups.length) setRaw(JSON.stringify({ g: data.group_index, key0: data.key0 } satisfies Stand));
      });
    return () => {
      alive = false;
    };
  }, [user, raw, topic.slug, topic.groups.length, setRaw]);

  /** Keeps the choice on this device and, when signed in, in the account. */
  const keep = (s: Stand) => {
    setRaw(JSON.stringify(s));
    const supabase = getSupabase();
    if (supabase && user) {
      // Supabase requests only run once awaited/then'd; keep the device copy even if this fails.
      supabase
        .from("stands")
        .upsert({ topic_slug: topic.slug, group_index: s.g, key0: s.key0, updated_at: new Date().toISOString() })
        .then(({ error }) => {
          if (error) console.warn("Couldn't save your stand to your account:", error.message);
        });
    }
  };
  const [pick, setPick] = useState<number | null>(null);
  const [key0, setKey0] = useState<boolean | null>(null);
  const [text, setText] = useState("");
  const [matchNote, setMatchNote] = useState("");

  const card: CSSProperties = bare
    ? {}
    : {
        padding: "clamp(20px,3vw,32px)",
        border: "1px solid rgb(var(--accent-rgb) / .55)",
        borderRadius: 16,
        background: "rgb(var(--accent-rgb) / .06)",
      };

  if (stand) {
    const g = topic.groups[stand.g];
    const s = stats.perGroup[stand.g];
    const pct = Math.round(s.pct);
    const biggest = stats.perGroup.reduce((bi, x, i, arr) => (x.count > arr[bi].count ? i : bi), 0);
    // People on the same side, not counting the visitor's own answer.
    const others = s.count - (myAnswerGroup === stand.g ? 1 : 0);
    const answered = myAnswerGroup !== null;
    return (
      <section aria-labelledby="stand-title" style={card}>
        <p style={{ ...eyebrow, fontSize: 13, margin: "0 0 8px", color: "var(--accent-text)" }}>Where you stand</p>
        <h2 id="stand-title" style={{ margin: 0, fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: "clamp(28px,3.4vw,42px)", lineHeight: 1.1 }}>
          {stats.enough ? (
            <>
              You stand with <span style={{ color: "var(--accent-text)" }}>{pct}%</span> of people
            </>
          ) : others > 0 ? (
            <>
              You stand with <span style={{ color: "var(--accent-text)" }}>{fmt(others)}</span> {others === 1 ? "person" : "people"} so far
            </>
          ) : (
            "You're the first on this side"
          )}
        </h2>
        <p style={{ margin: "12px 0 0", fontSize: 18, color: "var(--fg2)", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 10px" }}>
          <strong style={{ color: "var(--fg)" }}>{g.name}</strong>
          <ClaimBadge kind={g.claim} style={{ fontSize: 11, padding: "3px 8px" }} />
          <span>
            {fmt(s.count)} of {fmt(stats.total)} answers
          </span>
        </p>
        <ul style={{ margin: "14px 0 0", paddingLeft: 20, fontSize: 17, color: "var(--fg2)", display: "grid", gap: 6 }}>
          {stats.enough ? (
            <li>
              {biggest === stand.g
                ? "Yours is the biggest side."
                : `The biggest side is “${topic.groups[biggest].name}” (${Math.round(stats.perGroup[biggest].pct)}%).${pct < 15 ? " Yours is a less common view." : ""}`}
            </li>
          ) : (
            <li>{`Once ${MIN_ANSWERS} people have answered, you'll see how your side compares. Add your answer to help get there.`}</li>
          )}
          {stand.key0 !== null && stats.enough && (
            <li>
              {stand.key0
                ? `Like ${stats.agreePct}% of people, you say ${topic.key0.idea} matters: you're on the hard-truth side.`
                : `Most people (${stats.agreePct}%) say ${topic.key0.idea} matters. You're in the ${100 - stats.agreePct}% who don't, so it's worth reading why they think so.`}
            </li>
          )}
        </ul>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 20px", marginTop: 20 }}>
          <button type="button" className="hv-accent-bg" style={accentBtn} onClick={() => onSeeSide(stand.g)}>
            See your side →
          </button>
          {!answered && (
            <AnswerLink href={`/share?t=${topic.slug}&side=${stand.g}`} style={{ fontWeight: 700, fontSize: 17 }}>
              Add your answer
            </AnswerLink>
          )}
          <button
            type="button"
            style={linkBtn}
            onClick={() => {
              setPick(stand.g);
              setKey0(stand.key0);
              setRaw(null);
            }}
          >
            Change my answer
          </button>
          <span style={{ fontSize: 14, color: "var(--fg4)" }}>{user ? "Saved privately to your account." : "Saved on this device only."}</span>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="stand-title" style={card}>
      {!bare && <p style={{ ...eyebrow, fontSize: 13, margin: "0 0 8px", color: "var(--accent-text)" }}>Before you look</p>}
      <h2 id="stand-title" className={bare ? "sr-only" : undefined} style={{ margin: 0, fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: "clamp(28px,3.4vw,42px)", lineHeight: 1.1 }}>
        Where do you stand?
      </h2>
      {!bare && (
        <p style={{ margin: "10px 0 0", fontSize: 17, color: "var(--fg2)" }}>
          Pick the side closest to yours, then see how many people stand with you.
        </p>
      )}

      <ul role="radiogroup" aria-label="Closest answer" style={{ listStyle: "none", margin: "18px 0 0", padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,260px),1fr))", gap: 8 }}>
        {topic.groups.map((g, i) => (
          <li key={g.name}>
            <button type="button" role="radio" aria-checked={pick === i} onClick={() => setPick(i)} style={optionBtn(pick === i)}>
              <span style={{ fontWeight: 700, fontSize: 17 }}>{g.name}</span>
              <span style={{ fontSize: 15, color: "var(--fg3)" }}>{g.summary}</span>
            </button>
          </li>
        ))}
      </ul>

      <details style={{ marginTop: 14 }}>
        <summary style={{ cursor: "pointer", fontWeight: 700, fontSize: 16, color: "var(--accent-text)" }}>Or say it in your own words</summary>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 10 }}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={200}
            placeholder="e.g. I just go to bed at the same time every night"
            aria-label="Your answer in your own words"
            style={{
              flex: "1 1 240px",
              minWidth: 0,
              font: "inherit",
              fontSize: 17,
              color: "var(--field-fg)",
              background: "var(--field-bg)",
              border: "1px solid rgb(var(--fg-rgb) / .18)",
              borderRadius: 14,
              padding: "11px 14px",
            }}
          />
          <button
            type="button"
            style={pillBtn}
            onClick={() => {
              const g = closestGroup(topic, text);
              if (g < 0) setMatchNote("Couldn't match that yet. Try a few more words, or pick one above.");
              else {
                setPick(g);
                setMatchNote(`Sounds closest to “${topic.groups[g].name}”. Change it above if that's not right.`);
              }
            }}
          >
            Find my group
          </button>
        </div>
        {matchNote && (
          <p role="status" style={{ margin: "8px 0 0", fontSize: 15, color: "var(--fg2)" }}>
            {matchNote}
          </p>
        )}
      </details>

      <fieldset style={{ border: 0, padding: 0, margin: "18px 0 0" }}>
        <legend style={{ fontSize: 17, fontWeight: 700, padding: 0 }}>
          {`Is ${topic.key0.idea} a big part of it for you?`}
        </legend>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
          {[
            [true, "Yes"],
            [false, "Not really"],
          ].map(([v, label]) => (
            <button
              key={String(v)}
              type="button"
              aria-pressed={key0 === v}
              onClick={() => setKey0(key0 === v ? null : (v as boolean))}
              style={{ ...pillBtn, padding: "9px 18px", ...(key0 === v ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "var(--accent)" } : null) }}
            >
              {label as string}
            </button>
          ))}
        </div>
      </fieldset>

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 18px", marginTop: 20 }}>
        <button
          type="button"
          className="hv-accent-bg"
          disabled={pick === null}
          onClick={() => pick !== null && keep({ g: pick, key0 })}
          style={{ ...accentBtn, opacity: pick === null ? 0.5 : 1, cursor: pick === null ? "not-allowed" : "pointer" }}
        >
          Show me where I stand
        </button>
        <span style={{ fontSize: 14, color: "var(--fg4)" }}>{user ? "Saved privately to your account; nothing is posted." : "Your choice stays on this device; nothing is posted."}</span>
      </div>
    </section>
  );
}
