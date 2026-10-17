"use client";

import Link from "next/link";
import { useSyncExternalStore, type CSSProperties } from "react";
import type { Answer, TopicData } from "@/data/topics/types";
import type { AnswerStats } from "@/data/topics/stats";
import { AnswerButtons } from "@/components/topic/AnswerButtons";
import { useAnswerActions } from "@/components/topic/answer-actions";
import { useFollows } from "@/lib/follows";
import { HEADER_SERIF, eyebrow } from "@/lib/styles";
import { SAVED_SOURCES_KEY, useSavedSet } from "@/lib/useSavedSet";
import { useSideSummary } from "@/components/topic/side-summaries";
import { ClaimBadge, Evidence } from "./claims";
import { AnswerLink } from "@/components/AnswerLink";
import { useAvatar } from "@/lib/avatars";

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

/** A person's photo, or their initials when they have none. Pass `id` to show their photo. */
export function Avatar({ name, size = 44, id }: { name: string; size?: number; id?: string | null }) {
  const photo = useAvatar(id);
  const box: CSSProperties = { flex: "none", display: "inline-grid", placeItems: "center", width: size, height: size, borderRadius: "50%" };
  if (photo)
    // eslint-disable-next-line @next/next/no-img-element -- small photo from Supabase Storage
    return <img src={photo} alt="" aria-hidden="true" width={size} height={size} loading="lazy" style={{ ...box, objectFit: "cover", background: "var(--sunk)" }} />;
  return (
    <span aria-hidden="true" style={{ ...box, background: "var(--accent)", color: "var(--on-accent)", fontWeight: 700, fontSize: size * 0.38 }}>
      {initials(name)}
    </span>
  );
}

/** Follow / Following toggle for a person (saved to the account; signed-out visitors are asked to sign in). */
export function FollowButton({ person, name, style }: { person: string; name: string; style?: CSSProperties }) {
  const follows = useFollows();
  const on = follows.people.has(person);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Following ${name}. Unfollow` : `Follow ${name}`}
      onClick={() => follows.togglePerson(person, name)}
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
        ...style,
      }}
    >
      {on ? "Following ✓" : "Follow"}
    </button>
  );
}

const useAnswerActionsMe = () => useAnswerActions()?.me ?? null;

/** Who wrote an answer, with Follow and a link to their profile. */
function AuthorCard({ answer }: { answer: Answer }) {
  const own = useAnswerActionsMe() === answer.person;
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
      <Avatar name={answer.name} id={answer.person} />
      <div style={{ flex: "1 1 140px", minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 17 }}>{answer.name}</div>
        <div style={{ fontSize: 15, color: "var(--fg3)" }}>{answer.role ?? "Shares their view"}</div>
      </div>
      {!own && <FollowButton person={answer.person} name={answer.name} />}
      <Link href={`/people/${answer.person}`} style={{ flexBasis: "100%", fontSize: 15, fontWeight: 700 }}>
        {own ? "Your answers on every topic →" : <>View {answer.name}&apos;s answers on every topic →</>}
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
        ← All sides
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
        Named by the people who answered. Sunward hasn&apos;t checked it.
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
              <strong style={{ color: "var(--fg)" }}>{a.viewpoint}</strong> {a.explanation}
              <span style={{ display: "block", marginTop: 3, fontSize: 13, color: "var(--fg4)" }}>
                {a.name}
                {a.role ? ` · ${a.role}` : ""}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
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
        border: `1px solid ${on ? "var(--fg)" : "rgb(var(--fg-rgb) / .3)"}`,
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
          background: on ? "var(--fg)" : "rgb(var(--fg-rgb) / .25)",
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
  plain = false,
}: {
  topic: TopicData;
  stats: AnswerStats;
  openGroup: (g: number) => void;
  /** On its own (no 3D view next to it): the section already has a heading. */
  plain?: boolean;
}) {
  return (
    <>
      {!plain && <h3 style={panelH3}>The {topic.groups.length} sides</h3>}
      <p style={{ margin: plain ? "0 0 14px" : "8px 0 16px", fontSize: 16, color: "var(--fg3)" }}>
        {plain ? `${topic.groups.length} sides. Pick one to read what its people say.` : `Pick a side to read its answers${stats.total ? ", or open one answer from the view" : ""}.`}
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
                {fmt(stats.perGroup[i].count)} {stats.perGroup[i].count === 1 ? "answer" : "answers"}
                {stats.enough ? ` · ${Math.round(stats.perGroup[i].pct)}%` : ""}
              </span>
              <span />
              <SideSummaryText side={i} fallback={g.summary} />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** "What people here say": the side's AI summary, labelled as one, with how many answers it covers. */
export function SideSummaryText({ side, large = false, fallback }: { side: number; large?: boolean; fallback?: string }) {
  const s = useSideSummary(side);
  if (!s) {
    return fallback ? (
      <span className="sw-clamp-2" style={{ marginTop: 2, fontSize: 15, lineHeight: 1.45, color: "var(--fg2)" }}>
        {fallback}
      </span>
    ) : null;
  }
  return (
    <span style={{ display: "block", marginTop: large ? 4 : 2 }}>
      <span style={{ display: "block", fontSize: large ? 17 : 15, lineHeight: 1.45, color: "var(--fg2)" }}>{s.summary}</span>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 4, fontSize: 12, color: "var(--fg4)" }} title="Written by AI from the answers on this side. Editors can correct it.">
        <span aria-hidden="true">✦</span>
        {`AI summary of ${s.answers_used} ${s.answers_used === 1 ? "answer" : "answers"}`}
      </span>
    </span>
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
  // The sources people on this side cite most.
  const counts = new Map<string, number>();
  for (const a of list) if (a.source) counts.set(a.source, (counts.get(a.source) ?? 0) + 1);
  const cited = [...counts.entries()]
    .map(([name, n]) => ({ name, n }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 6);
  return (
    <>
      <button type="button" onClick={back} style={linkBtn}>
        ← All sides
      </button>
      <p style={{ ...eyebrow, fontSize: 13, margin: "16px 0 6px" }}>
        Side {String(g + 1).padStart(2, "0")} of {topic.groups.length}
      </p>
      <h3 style={panelH3}>{grp.name}</h3>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginTop: 12 }}>
        <ClaimBadge kind={grp.claim} />
      </div>
      <Evidence kind={grp.claim} note={grp.claimNote} sources={grp.sources} />
      <p style={{ margin: "16px 0 0", fontSize: 20 }}>
        <strong style={{ fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: 30, color: "var(--accent-text)" }}>{fmt(s.count)}</strong>{" "}
        {s.count === 1 ? "person says this" : "people say this"}
        {stats.enough ? ` · ${s.pct.toFixed(1)}%` : ""}
      </p>
      <p style={{ margin: "12px 0 0", fontSize: 17, color: "var(--fg2)" }}>{grp.summary}</p>
      <div style={{ marginTop: 14 }}>
        <SideSummaryText side={g} large />
      </div>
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
      {s.count > 0 && (
        <p style={{ margin: "14px 0 0", fontSize: 15, color: "var(--fg3)" }}>
          {fmt(s.key0)} of them ({Math.round((s.key0 / s.count) * 100)}%) mention {topic.key0.word}.
        </p>
      )}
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
      {list.length === 0 && (
        <p style={{ margin: 0, fontSize: 16, color: "var(--fg2)" }}>
          No one has answered on this side yet.{" "}
          <AnswerLink href={`/share?t=${topic.slug}&side=${g}`} style={{ fontWeight: 700 }}>
            Be the first →
          </AnswerLink>
        </p>
      )}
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
              <strong style={{ color: "var(--fg)" }}>{a.viewpoint}</strong> {a.explanation}
              <span style={{ display: "block", marginTop: 3, fontSize: 13, color: "var(--fg4)" }}>
                {a.name}
                {a.role ? ` · ${a.role}` : ""} · {fmt(a.agree)} agree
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
  back,
}: {
  topic: TopicData;
  answer: Answer;
  onTruth: boolean;
  openGroup: (g: number) => void;
  openSource: (name: string) => void;
  back: () => void;
}) {
  const grp = topic.groups[answer.group];
  return (
    <>
      <button type="button" onClick={back} style={linkBtn}>
        ← All sides
      </button>
      <p style={{ ...eyebrow, fontSize: 13, margin: "16px 0 10px" }}>
        {answer.name}
        {answer.role ? ` · ${answer.role}` : ""} · {new Date(answer.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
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
        “{answer.viewpoint}”
      </blockquote>
      <p style={{ margin: "12px 0 0", fontSize: 17, lineHeight: 1.5, color: "var(--fg2)" }}>{answer.explanation}</p>
      <AnswerButtons answer={answer} />
      <AuthorCard answer={answer} />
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
          <dt style={{ ...eyebrow, fontSize: 12 }}>Side</dt>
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
          <dt style={{ ...eyebrow, fontSize: 12 }}>Mentions the hard truth ({topic.key0.word})</dt>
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
