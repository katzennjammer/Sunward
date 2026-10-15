"use client";

import { useContext, useEffect, useRef, useState } from "react";
import { SideSummariesContext } from "@/components/topic/side-summaries";
import { type AnswerStats, type SideCover } from "@/data/topics/stats";
import { countryName } from "@/data/countries";
import type { TopicData } from "@/data/topics/types";
import { ClaimBadge } from "@/components/explore/claims";
import { accentBtn, fmt, linkBtn, pillBtn, useReducedMotion } from "@/components/explore/panels";
import { SERIF } from "@/lib/styles";
import { AnswerLink } from "@/components/AnswerLink";

const mod = (a: number, n: number) => ((a % n) + n) % n;
const STEP_DEG = 60; // six faces

/**
 * Hexagonal prism of a topic's six sides. Each face shows the side, its label,
 * how many people answered there and its most agreed-with real answer, using
 * the same numbers as the rest of the page. Turn it by dragging, with the
 * arrow keys or the buttons.
 */
export function HexPrism({
  topic,
  stats,
  covers,
  openGroup,
  step,
  setStep,
  mine = null,
}: {
  topic: TopicData;
  stats: AnswerStats;
  /** Each side's most agreed-with answer (or null). */
  /** Per side: who says it and who said it first (no single answer is shown as the side's cover). */
  covers: SideCover[];
  openGroup: (g: number) => void;
  /** Which side faces the viewer (any integer; side = step mod 6). Owned by the page so links can turn it. */
  step: number;
  setStep: (fn: (s: number) => number) => void;
  /** The visitor's own group from "Where do you stand?", marked "You're here". */
  mine?: number | null;
}) {
  const groups = topic.groups;
  const N = groups.length;
  const reduced = useReducedMotion();
  const ai = useContext(SideSummariesContext);
  const stageRef = useRef<HTMLDivElement>(null);
  const dx0 = useRef(0);
  const [stageW, setStageW] = useState(800);
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);

  // Face width follows the stage, leaving room for the two neighbouring faces.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setStageW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const w = Math.round(Math.max(250, Math.min(430, stageW * 0.54)));
  const h = w < 300 ? 620 : w < 360 ? 580 : 540;
  const r = (w / 2) * Math.sqrt(3); // apothem of a regular hexagon with side w
  const angle = -step * STEP_DEG + drag;
  const cur = mod(step, N);
  // On narrow screens the neighbouring faces are too thin to read, so they turn into dark edges.
  const narrow = stageW < 520;

  const turn = (d: number) => {
    setStep((s) => s + d);
    setDrag(0);
  };

  const endDrag = () => {
    if (!dragging) return;
    let ns = Math.round(step - drag / STEP_DEG);
    if (ns === step && Math.abs(drag) > 18) ns += drag < 0 ? 1 : -1;
    setDragging(false);
    setDrag(0);
    setStep(() => ns);
  };

  return (
    <div
      style={{
        border: "1px solid rgb(var(--fg-rgb) / .18)",
        borderRadius: 16,
        padding: "40px 0 28px",
        background: "var(--sunk)",
        overflow: "hidden",
      }}
    >
      <div
        ref={stageRef}
        tabIndex={0}
        role="group"
        aria-roledescription="hexagonal prism"
        aria-label={`${N} sides. Drag sideways or use the left and right arrow keys to turn.`}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            turn(e.key === "ArrowRight" ? 1 : -1);
          }
          if (e.key === "Enter") openGroup(cur);
        }}
        onPointerDown={(e) => {
          if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
          dx0.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          setDrag(0);
        }}
        onPointerMove={(e) => {
          if (dragging) setDrag((e.clientX - dx0.current) * 0.35);
        }}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        style={{
          perspective: 1600,
          display: "flex",
          justifyContent: "center",
          touchAction: "pan-y",
          cursor: dragging ? "grabbing" : "grab",
          userSelect: "none",
          borderRadius: 12,
        }}
      >
        <div
          style={{
            position: "relative",
            width: w,
            height: h,
            transformStyle: "preserve-3d",
            transform: `translateZ(${(-r).toFixed(1)}px) rotateY(${angle}deg)`,
            transition: dragging || reduced ? "none" : "transform .8s cubic-bezier(.2,.75,.2,1)",
          }}
        >
          {groups.map((g, i) => {
            const rel = mod(i * STEP_DEG + angle + 180, 360) - 180;
            const front = Math.abs(rel) < STEP_DEG / 2;
            const shade = Math.min(narrow ? 0.94 : 0.85, (1 - Math.cos((rel * Math.PI) / 180)) * (narrow ? 1.9 : 0.6));
            const s = stats.perGroup[i];
            const cover = covers[i];
            return (
              <article
                key={g.name}
                aria-hidden={!front}
                inert={!front}
                style={{
                  position: "absolute",
                  inset: 0,
                  transform: `rotateY(${i * STEP_DEG}deg) translateZ(${r.toFixed(1)}px)`,
                  backfaceVisibility: "hidden",
                  WebkitBackfaceVisibility: "hidden",
                  background: "var(--surface)",
                  border: "1px solid rgb(var(--accent-rgb) / .5)",
                  borderRadius: 14,
                  padding: w < 300 ? 20 : 26,
                  display: "flex",
                  flexDirection: "column",
                  gap: 14,
                  overflow: "hidden",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  <div style={{ flex: 1, minWidth: 0, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 8px" }}>
                    <ClaimBadge kind={g.claim} style={{ fontSize: 11, padding: "3px 9px" }} />
                    {mine === i && <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".12em", textTransform: "uppercase", color: "var(--on-accent)", background: "var(--accent)", borderRadius: 999, padding: "3px 9px", whiteSpace: "nowrap" }}>You&apos;re here</span>}
                  </div>
                  <span style={{ fontFamily: SERIF, fontSize: 28, color: "var(--accent-text)" }}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </div>
                <h3 style={{ margin: 0, fontFamily: SERIF, fontWeight: 400, fontSize: w < 300 ? 28 : 32, lineHeight: 1.05, letterSpacing: "-.02em", color: "var(--fg)" }}>
                  {g.name}
                </h3>
                <p style={{ margin: 0, fontSize: 18, lineHeight: 1.45, color: "var(--fg)" }}>{g.summary}</p>
                <p className="sw-clamp-2" style={{ margin: "-6px 0 0", fontSize: 14, lineHeight: 1.4, color: "var(--fg3)" }}>
                  {g.sources?.length ? `Evidence: ${g.sources.map((x) => x.title).join("; ")}` : g.claimNote}
                </p>
                <div style={{ paddingTop: 12, borderTop: "1px solid rgb(var(--fg-rgb) / .18)", minHeight: 0, overflow: "hidden" }}>
                  {ai[i] ? (
                    <>
                      <p style={{ margin: 0, fontSize: 12, fontWeight: 600, letterSpacing: ".08em", textTransform: "uppercase", color: "var(--fg3)" }}>{`✦ AI summary of ${ai[i]!.answers_used} ${ai[i]!.answers_used === 1 ? "answer" : "answers"}`}</p>
                      <p className="sw-clamp-3" style={{ margin: "4px 0 0", fontSize: 16, lineHeight: 1.45, color: "var(--fg)" }}>
                        {ai[i]!.summary}
                      </p>
                    </>
                  ) : cover.first ? (
                    <>
                      {cover.roles && (
                        <>
                          <p style={{ margin: 0, fontSize: 12, fontWeight: 600, letterSpacing: ".08em", textTransform: "uppercase", color: "var(--fg3)" }}>Who says it</p>
                          <p style={{ margin: "4px 0 0", fontSize: 16, color: "var(--fg)" }}>{cover.roles}</p>
                        </>
                      )}
                      <p style={{ margin: "10px 0 0", fontSize: 12, fontWeight: 600, letterSpacing: ".08em", textTransform: "uppercase", color: "var(--fg3)" }}>First said by</p>
                      <p style={{ margin: "4px 0 0", fontSize: 16, color: "var(--fg)" }}>
                        {cover.first.name}
                        <span style={{ color: "var(--fg3)" }}>
                          {[cover.first.role, countryName(cover.first.country)].filter(Boolean).map((x) => ` · ${x}`)}
                        </span>
                      </p>
                    </>
                  ) : (
                    <p style={{ margin: 0, fontSize: 16, color: "var(--fg2)" }}>
                      No one has answered on this side yet.{" "}
                      <AnswerLink href={`/share?t=${topic.slug}&side=${i}`} style={{ fontWeight: 700 }}>
                        Be the first →
                      </AnswerLink>
                    </p>
                  )}
                </div>
                <div
                  style={{
                    marginTop: "auto",
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 15,
                    color: "var(--fg3)",
                    paddingTop: 12,
                    borderTop: "1px solid rgb(var(--fg-rgb) / .18)",
                  }}
                >
                  <span>
                    {fmt(s.count)} {s.count === 1 ? "answer" : "answers"}
                    {stats.enough ? ` · ${Math.round(s.pct)}%` : ""}
                  </span>
                  <button type="button" onClick={() => openGroup(i)} style={linkBtn}>
                    {s.count ? `Read ${s.count === 1 ? "it" : `all ${fmt(s.count)}`} →` : "About this side →"}
                  </button>
                </div>
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: "#000",
                    opacity: shade,
                    pointerEvents: "none",
                    transition: dragging || reduced ? "none" : "opacity .8s",
                  }}
                />
              </article>
            );
          })}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignItems: "center",
          gap: "12px 20px",
          marginTop: 32,
          padding: "0 16px",
        }}
      >
        <button type="button" onClick={() => turn(-1)} className="hv-outline" style={pillBtn}>
          ← Previous side
        </button>
        <div aria-live="polite" style={{ fontSize: 17, color: "var(--fg2)", textAlign: "center" }}>
          Side {cur + 1} of {N} · {groups[cur].name}
        </div>
        <button type="button" onClick={() => turn(1)} className="hv-accent-bg" style={accentBtn}>
          Next side →
        </button>
      </div>
      <p style={{ margin: "14px 16px 0", textAlign: "center", fontSize: 15, color: "var(--fg4)" }}>
        Tip: drag the prism sideways, or use the arrow keys.
      </p>
    </div>
  );
}
