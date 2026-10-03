"use client";

import Link from "next/link";
import { useSyncExternalStore, type CSSProperties } from "react";
import type { Answer, TopicData } from "@/data/topics/types";
import type { AnswerStats } from "@/data/topics/answers";
import { HEADER_SERIF, eyebrow } from "@/lib/styles";
import { FOLLOWS_KEY, SAVED_SOURCES_KEY, useSavedSet } from "@/lib/useSavedSet";
import { ClaimBadge } from "./claims";

/* Shared pieces for the topic views (hexagonal prism, Brain Form, 3D maze): styles, the details panel and toggles. */

export const fmt = (n: number) => n.toLocaleString("en-US");

export const srOnly: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
};

export const segWrap: CSSProperties = {
  display: "inline-flex",
  flexWrap: "wrap",
  padding: 4,
  gap: 2,
  border: "1px solid rgb(var(--fg-rgb) / .3)",
  borderRadius: 999,
  maxWidth: "100%",
};
export const segBtn = (on: boolean): CSSProperties => ({
  font: "inherit",
  fontSize: 16,
  fontWeight: 700,
  whiteSpace: "nowrap",
  border: 0,
  borderRadius: 999,
  padding: "9px 16px",
  cursor: "pointer",
  background: on ? "var(--accent)" : "transparent",
  color: on ? "var(--on-accent)" : "var(--fg)",
});
export const pillBtn: CSSProperties = {
  font: "inherit",
  fontSize: 17,
  fontWeight: 700,
  color: "var(--fg)",
  background: "transparent",
  border: "1px solid rgb(var(--fg-rgb) / .45)",
  borderRadius: 999,
  padding: "12px 22px",
  cursor: "pointer",
};
export const accentBtn: CSSProperties = { ...pillBtn, color: "var(--on-accent)", background: "var(--accent)", border: "1px solid var(--accent)" };
export const zoomBtn: CSSProperties = {
  font: "inherit",
  fontSize: 24,
  lineHeight: 1,
  width: 44,
  height: 44,
  color: "var(--fg)",
  background: "var(--control-bg)",
  border: "1px solid rgb(var(--fg-rgb) / .35)",
  borderRadius: "50%",
  cursor: "pointer",
};
export const linkBtn: CSSProperties = {
  font: "inherit",
  fontSize: 16,
  fontWeight: 700,
  color: "var(--accent-text)",
  background: "none",
  border: 0,
  padding: 0,
  cursor: "pointer",
};
export const panelH3: CSSProperties = {
  margin: 0,
  fontFamily: HEADER_SERIF,
  fontWeight: 400,
  fontSize: "clamp(28px,3vw,34px)",
  lineHeight: 1.1,
  color: "var(--fg)",
};

const motionQuery = "(prefers-reduced-motion: reduce)";
export function useReducedMotion() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(motionQuery);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(motionQuery).matches,
    () => false,
  );
}

export type Selection =
  | { kind: "none" }
  | { kind: "group"; g: number }
  | { kind: "answer"; i: number }
  | { kind: "source"; name: string };

/* ---------------------------------------------------------- people & sources */

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{
        flex: "none",
        display: "inline-grid",
        placeItems: "center",
        width: size,
        height: size,
        borderRadius: "50%",
        background: "var(--accent)",
        color: "var(--on-accent)",
        fontWeight: 700,
        fontSize: size * 0.38,
      }}
    >
      {initials(name)}
    </span>
  );
}

/** Follow / Following toggle for a test person (kept on this device until accounts exist). */
export function FollowButton({ person, name }: { person: number; name: string }) {
  const follows = useSavedSet<number>(FOLLOWS_KEY);
  const on = follows.has(person);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Following ${name}. Unfollow` : `Follow ${name}`}
      onClick={() => follows.toggle(person)}
      style={{
        font: "inherit",
        fontSize: 15,
        fontWeight: 700,
        whiteSpace: "nowrap",
        color: on ? "var(--fg)" : "var(--on-accent)",
        background: on ? "transparent" : "var(--accent)",
        border: `1px solid ${on ? "rgb(var(--fg-rgb) / .4)" : "var(--accent)"}`,
        borderRadius: 999,
        padding: "7px 16px",
        cursor: "pointer",
      }}
    >
      {on ? "Following ✓" : "Follow"}
    </button>
  );
}

/** Who wrote an answer, with Follow and a link to their profile. */
function AuthorCard({ answer, size }: { answer: Answer; size: number }) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "10px 14px",
        marginTop: 18,
        padding: "14px 16px",
        border: "1px solid rgb(var(--fg-rgb) / .18)",
        borderRadius: 16,
        background: "var(--surface)",
      }}
    >
      <Avatar name={answer.name} />
      <div style={{ flex: "1 1 140px", minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 17 }}>{answer.name}</div>
        <div style={{ fontSize: 15, color: "var(--fg3)" }}>
          {answer.role}, {answer.age}
        </div>
      </div>
      <FollowButton person={answer.person} name={answer.name} />
      <Link href={`/people/${answer.person}?n=${size}`} style={{ flexBasis: "100%", fontSize: 15, fontWeight: 700 }}>
        View {answer.name}&apos;s answers on every topic →
      </Link>
    </div>
  );
}

/** A cited source: who cites it in this topic, Save, and where the original link will go. */
export function SourcePanel({
  topic,
  name,
  answers,
  pickAnswer,
  openGroup,
  back,
}: {
  topic: TopicData;
  name: string;
  /** Answers currently shown on the page (the source's citations are counted among these). */
  answers: Answer[];
  pickAnswer: (a: Answer) => void;
  openGroup: (g: number) => void;
  back: () => void;
}) {
  const saved = useSavedSet<string>(SAVED_SOURCES_KEY);
  const citing = answers.filter((a) => a.source === name);
  const byGroup = topic.groups.map((_, g) => citing.filter((a) => a.group === g).length);
  return (
    <>
      <button type="button" onClick={back} style={linkBtn}>
        ← All groups
      </button>
      <p style={{ ...eyebrow, fontSize: 13, margin: "16px 0 8px" }}>Source</p>
      <h3 style={{ ...panelH3, display: "flex", gap: 10, alignItems: "baseline" }}>
        <span aria-hidden="true">📄</span>
        {name}
      </h3>
      <p style={{ margin: "10px 0 0", fontSize: 16, color: "var(--fg2)" }}>
        Cited by <strong>{fmt(citing.length)}</strong> {citing.length === 1 ? "answer" : "answers"} in this topic. A source is
        something people point to; it isn&apos;t a person, so you can save it but not follow it.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, marginTop: 14 }}>
        <button
          type="button"
          aria-pressed={saved.has(name)}
          onClick={() => saved.toggle(name)}
          style={{ ...pillBtn, padding: "8px 16px", fontSize: 15 }}
        >
          {saved.has(name) ? "Saved ✓" : "Save source"}
        </button>
      </div>
      <p style={{ margin: "12px 0 0", fontSize: 14, color: "var(--fg4)" }}>
        Test data: a link to the original is added once sources are checked.
      </p>
      <p style={{ ...eyebrow, fontSize: 12, margin: "18px 0 8px" }}>Cited in</p>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 4 }}>
        {byGroup.map((n, g) =>
          n ? (
            <li key={g}>
              <button type="button" onClick={() => openGroup(g)} style={{ ...linkBtn, fontWeight: 400, color: "var(--fg2)" }}>
                {topic.groups[g].name} · {fmt(n)}
              </button>
            </li>
          ) : null,
        )}
      </ul>
      <p style={{ ...eyebrow, fontSize: 12, margin: "18px 0 8px" }}>Answers that cite it</p>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, maxHeight: 280, overflowY: "auto", borderTop: "1px solid rgb(var(--fg-rgb) / .18)" }}>
        {citing.slice(0, 50).map((a) => (
          <li key={a.id}>
            <button
              type="button"
              onClick={() => pickAnswer(a)}
              className="hv-color"
              style={{ display: "block", width: "100%", textAlign: "left", font: "inherit", fontSize: 15, lineHeight: 1.45, color: "var(--fg2)", background: "none", border: 0, borderBottom: "1px solid rgb(var(--fg-rgb) / .12)", padding: "10px 4px", cursor: "pointer" }}
            >
              {a.text}
              <span style={{ display: "block", marginTop: 3, fontSize: 13, color: "var(--fg4)" }}>
                {a.name} · {a.role}, {a.age}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export function TestDataBadge() {
  return (
    <span
      style={{
        display: "inline-block",
        fontSize: 13,
        fontWeight: 700,
        letterSpacing: ".12em",
        textTransform: "uppercase",
        color: "var(--warn)",
        border: "1px dashed rgba(242,177,52,.8)",
        borderRadius: 999,
        padding: "4px 11px",
        whiteSpace: "nowrap",
      }}
    >
      Test data
    </span>
  );
}

/* ----------------------------------------------------------- sub-parts */

export function LineKey({ color, label, thick }: { color: string; label: string; thick?: boolean }) {
  return (
    <li style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <span
        aria-hidden="true"
        style={{ flex: "none", width: 30, height: thick ? 5 : 3, background: color, borderRadius: 2 }}
      />
      {label}
    </li>
  );
}

export function TruthToggle({ on, set }: { on: boolean; set: (fn: (v: boolean) => boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => set((v) => !v)}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 12,
        font: "inherit",
        fontSize: 16,
        fontWeight: 700,
        color: "var(--fg)",
        background: on ? "rgba(224,57,43,.18)" : "transparent",
        border: `1px solid ${on ? "#e0392b" : "rgb(var(--fg-rgb) / .3)"}`,
        borderRadius: 999,
        padding: "8px 16px 8px 10px",
        cursor: "pointer",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          position: "relative",
          width: 40,
          height: 24,
          borderRadius: 999,
          background: on ? "#e0392b" : "rgb(var(--fg-rgb) / .25)",
          transition: "background .2s",
          flex: "none",
        }}
      >
        <span
          style={{
            position: "absolute",
            top: 3,
            left: on ? 19 : 3,
            width: 18,
            height: 18,
            borderRadius: "50%",
            background: "#f3eee2",
            transition: "left .2s",
          }}
        />
      </span>
      Show the hard truth
    </button>
  );
}

export function OverviewPanel({
  topic,
  stats,
  openGroup,
}: {
  topic: TopicData;
  stats: AnswerStats;
  openGroup: (g: number) => void;
}) {
  return (
    <>
      <h3 style={panelH3}>The {topic.groups.length} groups</h3>
      <p style={{ margin: "8px 0 16px", fontSize: 16, color: "var(--fg3)" }}>
        Pick a group to read its answers, or open one answer from the view.
      </p>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
        {topic.groups.map((g, i) => (
          <li key={g.name}>
            <button
              type="button"
              onClick={() => openGroup(i)}
              className="hv-outline"
              style={{
                width: "100%",
                display: "grid",
                gridTemplateColumns: "auto minmax(0,1fr)",
                gap: "4px 12px",
                textAlign: "left",
                font: "inherit",
                color: "var(--fg)",
                background: "rgb(var(--fg-rgb) / .04)",
                border: "1px solid rgb(var(--fg-rgb) / .2)",
                borderRadius: 16,
                padding: "12px 14px",
                cursor: "pointer",
              }}
            >
              <span style={{ fontFamily: HEADER_SERIF, fontSize: 22, color: "var(--accent-text)", lineHeight: 1.1 }}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <span style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.25 }}>{g.name}</span>
              <span />
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 10px", fontSize: 15, color: "var(--fg3)" }}>
                <ClaimBadge kind={g.claim} style={{ fontSize: 11, padding: "3px 8px" }} />
                {fmt(stats.perGroup[i].count)} people · {Math.round(stats.perGroup[i].pct)}%
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export function GroupPanel({
  topic,
  g,
  stats,
  list,
  limit,
  more,
  pickAnswer,
  openSource,
  back,
}: {
  topic: TopicData;
  g: number;
  stats: AnswerStats;
  list: Answer[];
  limit: number;
  more: () => void;
  /** Called with the answer itself (callers look up its index in whatever list they show). */
  pickAnswer: (a: Answer) => void;
  openSource: (name: string) => void;
  back: () => void;
}) {
  const grp = topic.groups[g];
  const s = stats.perGroup[g];
  const cited = grp.sources
    .map((name) => ({ name, n: list.filter((a) => a.source === name).length }))
    .filter((x) => x.n > 0);
  return (
    <>
      <button type="button" onClick={back} style={linkBtn}>
        ← All groups
      </button>
      <p style={{ ...eyebrow, fontSize: 13, margin: "16px 0 6px" }}>
        Group {String(g + 1).padStart(2, "0")} of {topic.groups.length}
      </p>
      <h3 style={panelH3}>{grp.name}</h3>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginTop: 12 }}>
        <ClaimBadge kind={grp.claim} />
      </div>
      <p style={{ margin: "8px 0 0", fontSize: 15, color: "var(--fg3)" }}>{grp.claimNote}</p>
      <p style={{ margin: "16px 0 0", fontSize: 20 }}>
        <strong style={{ fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: 30, color: "var(--accent-text)" }}>{fmt(s.count)}</strong>{" "}
        people say this · {s.pct.toFixed(1)}%
      </p>
      <p style={{ margin: "12px 0 0", fontSize: 17, color: "var(--fg2)" }}>{grp.summary}</p>
      <ul aria-label="Keywords" style={{ listStyle: "none", margin: "14px 0 0", padding: 0, display: "flex", flexWrap: "wrap", gap: 8 }}>
        {grp.keywords.map((k) => (
          <li
            key={k}
            style={{ fontSize: 15, border: "1px solid rgb(var(--fg-rgb) / .35)", borderRadius: 999, padding: "3px 12px" }}
          >
            {k}
          </li>
        ))}
      </ul>
      <p style={{ margin: "14px 0 0", fontSize: 15, color: "var(--fg3)" }}>
        {fmt(s.key0)} of them ({s.count ? Math.round((s.key0 / s.count) * 100) : 0}%) mention {topic.key0.word}.
      </p>
      {cited.length > 0 && (
        <>
          <p style={{ ...eyebrow, fontSize: 13, margin: "20px 0 8px" }}>Sources cited here</p>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
            {cited.map((c) => (
              <li key={c.name}>
                <button type="button" onClick={() => openSource(c.name)} style={{ ...linkBtn, fontWeight: 400, textAlign: "left", color: "var(--fg2)" }}>
                  <span aria-hidden="true">📄 </span>
                  <span style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>{c.name}</span> · {fmt(c.n)}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <p style={{ ...eyebrow, fontSize: 13, margin: "20px 0 8px" }}>Answers</p>
      <ul
        tabIndex={0}
        aria-label={`Answers in ${grp.name}`}
        style={{
          listStyle: "none",
          margin: 0,
          padding: 0,
          maxHeight: 340,
          overflowY: "auto",
          borderTop: "1px solid rgb(var(--fg-rgb) / .18)",
          overscrollBehavior: "contain",
        }}
      >
        {list.slice(0, limit).map((a) => (
          <li key={a.id}>
            <button
              type="button"
              onClick={() => pickAnswer(a)}
              className="hv-color"
              style={{
                display: "block",
                width: "100%",
                textAlign: "left",
                font: "inherit",
                fontSize: 15,
                lineHeight: 1.45,
                color: "var(--fg2)",
                background: "none",
                border: 0,
                borderBottom: "1px solid rgb(var(--fg-rgb) / .12)",
                padding: "10px 4px",
                cursor: "pointer",
              }}
            >
              {a.key0 && (
                <span aria-label="mentions key 0" style={{ color: "var(--key0)", fontWeight: 700 }}>
                  ●{" "}
                </span>
              )}
              {a.text}
              <span style={{ display: "block", marginTop: 3, fontSize: 13, color: "var(--fg4)" }}>
                {a.role}, {a.age}
                {a.source ? ` · cites ${a.source}` : ""}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {list.length > limit && (
        <button type="button" onClick={more} style={{ ...linkBtn, marginTop: 12 }}>
          Show more ({fmt(list.length - limit)} left)
        </button>
      )}
    </>
  );
}

export function AnswerPanel({
  topic,
  answer,
  onTruth,
  openGroup,
  openSource,
  size,
  back,
}: {
  topic: TopicData;
  answer: Answer;
  onTruth: boolean;
  openGroup: (g: number) => void;
  openSource: (name: string) => void;
  /** Size of the test set being shown (100 / 1,000 / 10,000), so profiles show the same answers. */
  size: number;
  back: () => void;
}) {
  const grp = topic.groups[answer.group];
  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 10 }}>
        <button type="button" onClick={back} style={linkBtn}>
          ← All groups
        </button>
        <TestDataBadge />
      </div>
      <p style={{ ...eyebrow, fontSize: 13, margin: "16px 0 10px" }}>
        {answer.role} · {answer.name}, {answer.age}
      </p>
      <blockquote
        style={{
          margin: 0,
          fontFamily: HEADER_SERIF,
          fontSize: "clamp(24px,2.4vw,30px)",
          lineHeight: 1.25,
          color: "var(--fg)",
        }}
      >
        “{answer.text}”
      </blockquote>
      <p style={{ margin: "12px 0 0", fontSize: 15, color: "var(--fg3)" }}>
        {fmt(answer.agree)} {answer.agree === 1 ? "person agrees" : "people agree"} · answer #{fmt(answer.id)}
      </p>
      <AuthorCard answer={answer} size={size} />
      <dl style={{ margin: "20px 0 0", display: "grid", gap: 0, fontSize: 16 }}>
        <div style={{ padding: "12px 0", borderTop: "1px solid rgb(var(--fg-rgb) / .18)" }}>
          <dt style={{ ...eyebrow, fontSize: 12 }}>Source</dt>
          <dd style={{ margin: "4px 0 0", fontSize: 17 }}>
            {answer.source ? (
              <button type="button" onClick={() => openSource(answer.source!)} style={{ ...linkBtn, fontSize: 17, textAlign: "left" }}>
                📄 {answer.source} →
              </button>
            ) : (
              "Own experience"
            )}
          </dd>
        </div>
        <div style={{ padding: "12px 0", borderTop: "1px solid rgb(var(--fg-rgb) / .18)" }}>
          <dt style={{ ...eyebrow, fontSize: 12 }}>Group</dt>
          <dd style={{ margin: "4px 0 0" }}>
            <button type="button" onClick={() => openGroup(answer.group)} style={{ ...linkBtn, fontSize: 18, textAlign: "left" }}>
              {grp.name} →
            </button>
            <div style={{ marginTop: 6 }}>
              <ClaimBadge kind={grp.claim} style={{ fontSize: 11, padding: "3px 8px" }} />
            </div>
          </dd>
        </div>
        <div style={{ padding: "12px 0", borderTop: "1px solid rgb(var(--fg-rgb) / .18)" }}>
          <dt style={{ ...eyebrow, fontSize: 12 }}>Mentions key 0 ({topic.key0.word})</dt>
          <dd style={{ margin: "4px 0 0", fontSize: 18, fontWeight: 700, color: answer.key0 ? "var(--key0)" : "var(--fg3)" }}>
            {answer.key0 ? "Yes" : "No"}
          </dd>
        </div>
        {onTruth && (
          <div style={{ padding: "12px 0", borderTop: "1px solid rgb(var(--fg-rgb) / .18)", color: "var(--fg2)" }}>
            <dt style={srOnly}>Hard truth</dt>
            <dd style={{ margin: 0 }}>The red hard-truth line passes through this answer.</dd>
          </div>
        )}
      </dl>
    </>
  );
}
