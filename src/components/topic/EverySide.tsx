"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { TopicDetail } from "@/data/content";
import { Marked } from "@/lib/marked";
import { SERIF, markStyle } from "@/lib/styles";

/* eslint-disable @next/next/no-img-element -- plain <img> keeps the design's exact sizing */

const mod = (a: number, n: number) => ((a % n) + n) % n;
const sideMark = markStyle(5, 5, true);

const tabBtn = (on: boolean): CSSProperties => ({
  font: "inherit",
  fontSize: 18,
  fontWeight: 700,
  whiteSpace: "nowrap",
  flex: "none",
  border: 0,
  borderRadius: 999,
  padding: "12px 24px",
  cursor: "pointer",
  background: on ? "var(--accent)" : "transparent",
  color: on ? "var(--on-accent)" : "var(--fg)",
});

/** "Every side" section: Prism / Brain Form views of a topic's viewpoints. */
export function EverySide({ topic }: { topic: TopicDetail }) {
  // Kept here (not in the views) so turning/opening state survives switching tabs, as in the design.
  const [view, setView] = useState<"prism" | "brain">("prism");
  const [prism, setPrism] = useState<PrismState>({ step: 0, drag: 0, dragging: false });
  const [w, setW] = useState(560);
  const [open, setOpen] = useState<number | null>(null);
  const isPrism = view === "prism";

  return (
    <section aria-labelledby="sides-title" style={{ padding: "20px 0 100px" }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 20,
          marginBottom: 28,
        }}
      >
        <h2
          id="sides-title"
          style={{
            margin: 0,
            fontFamily: SERIF,
            fontWeight: 500,
            fontSize: "clamp(38px,4vw,60px)",
            lineHeight: 1,
            color: "var(--fg)",
          }}
        >
          Every side
        </h2>
        <div
          role="tablist"
          aria-label="Choose a view"
          style={{ display: "flex", padding: 6, border: "1px solid rgb(var(--fg-rgb) / .3)", borderRadius: 999, gap: 4 }}
        >
          <button type="button" role="tab" aria-selected={isPrism} onClick={() => setView("prism")} style={tabBtn(isPrism)}>
            Prism
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isPrism}
            onClick={() => setView("brain")}
            style={tabBtn(!isPrism)}
          >
            Brain Form
          </button>
        </div>
      </div>

      {isPrism ? (
        <Prism topic={topic} s={prism} setS={setPrism} w={w} setW={setW} />
      ) : (
        <BrainForm topic={topic} open={open} setOpen={setOpen} />
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ Prism */

type PrismState = { step: number; drag: number; dragging: boolean };

function Prism({
  topic,
  s,
  setS,
  w,
  setW,
}: {
  topic: TopicDetail;
  s: PrismState;
  setS: React.Dispatch<React.SetStateAction<PrismState>>;
  w: number;
  setW: (w: number) => void;
}) {
  const sides = topic.sides;
  const N = sides.length;
  const stageRef = useRef<HTMLDivElement>(null);
  const dx0 = useRef(0);

  // Prism width follows the stage width (re-measured on resize and when the view is shown).
  useEffect(() => {
    const measure = () => {
      const el = stageRef.current;
      if (el) setW(Math.max(260, Math.min(600, el.clientWidth - 40)));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [setW]);

  const turn = useCallback((d: number) => setS((p) => ({ ...p, step: p.step + d, drag: 0 })), [setS]);

  const h = w < 440 ? 600 : w < 520 ? 540 : 480;
  const r = w / (2 * Math.tan(Math.PI / 3));
  const angle = -s.step * 120 + s.drag;
  const k = Math.round(-angle / 120);
  const faces = [0, 1, 2].map((f) => {
    const d = [-1, 0, 1].find((d) => mod(k + d, 3) === f)!;
    const rel = mod(f * 120 + angle + 180, 360) - 180;
    return {
      tf: `rotateY(${f * 120}deg) translateZ(${r.toFixed(1)}px)`,
      v: sides[mod(k + d, N)],
      num: String(mod(k + d, N) + 1).padStart(2, "0"),
      shade: Math.min(0.85, (1 - Math.cos((rel * Math.PI) / 180)) * 0.45).toFixed(2),
      hidden: d !== 0,
    };
  });
  const cur = sides[mod(s.step, N)];

  return (
    <div
      ref={stageRef}
      style={{
        border: "1px solid rgb(var(--fg-rgb) / .18)",
        borderRadius: 32,
        padding: "56px 16px 36px",
        background: "var(--sunk)",
      }}
    >
      <div
        tabIndex={0}
        role="group"
        aria-roledescription="rotating prism"
        aria-label="Viewpoints. Drag sideways or use the left and right arrow keys to turn."
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") {
            e.preventDefault();
            turn(1);
          }
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            turn(-1);
          }
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          dx0.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
          setS((p) => ({ ...p, dragging: true, drag: 0 }));
        }}
        onPointerMove={(e) => {
          const x = e.clientX;
          setS((p) => (p.dragging ? { ...p, drag: (x - dx0.current) * 0.4 } : p));
        }}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        style={{
          perspective: 1500,
          display: "flex",
          justifyContent: "center",
          touchAction: "pan-y",
          cursor: s.dragging ? "grabbing" : "grab",
          userSelect: "none",
          borderRadius: 20,
        }}
      >
        <div
          style={{
            position: "relative",
            width: w,
            height: h,
            transformStyle: "preserve-3d",
            transform: `translateZ(${(-r).toFixed(1)}px) rotateY(${angle}deg)`,
            transition: s.dragging ? "none" : "transform .9s cubic-bezier(.2,.75,.2,1)",
          }}
        >
          {faces.map((f, i) => (
            <article
              key={i}
              aria-hidden={f.hidden}
              style={{
                position: "absolute",
                inset: 0,
                transform: f.tf,
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                background: "var(--surface)",
                border: "1px solid rgb(255 122 77 / .5)",
                borderRadius: 24,
                padding: 32,
                display: "flex",
                flexDirection: "column",
                gap: 18,
                overflow: "hidden",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <img
                  src={f.v.img}
                  alt=""
                  draggable={false}
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: "50%",
                    objectFit: "cover",
                    objectPosition: f.v.pos,
                    border: "1px solid rgb(255 122 77 / .6)",
                    flex: "none",
                  }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 15,
                      fontWeight: 700,
                      letterSpacing: ".16em",
                      textTransform: "uppercase",
                      color: "var(--accent-text)",
                    }}
                  >
                    {f.v.role}
                  </div>
                  <div style={{ fontSize: 17, color: "var(--fg3)" }}>{f.v.who}</div>
                </div>
                <span style={{ fontFamily: SERIF, fontSize: 30, color: "var(--accent-text)" }}>{f.num}</span>
              </div>
              <h3
                style={{
                  margin: 0,
                  fontSize: "clamp(23px,2.4vw,28px)",
                  lineHeight: 1.25,
                  fontWeight: 700,
                  color: "var(--fg)",
                }}
              >
                {f.v.head}
              </h3>
              <p style={{ margin: 0, fontSize: 19, lineHeight: 1.55, color: "var(--fg2)" }}>
                <Marked text={f.v.text} markStyle={sideMark} />
              </p>
              <div
                style={{
                  marginTop: "auto",
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  gap: 10,
                  fontSize: 16,
                  color: "var(--fg3)",
                  paddingTop: 14,
                  borderTop: "1px solid rgb(var(--fg-rgb) / .18)",
                }}
              >
                <span>Source: {f.v.source}</span>
                <span>{f.v.agree} people agree</span>
              </div>
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: "#0d1510",
                  opacity: Number(f.shade),
                  pointerEvents: "none",
                }}
              ></div>
            </article>
          ))}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignItems: "center",
          gap: "16px 28px",
          marginTop: 40,
        }}
      >
        <button
          type="button"
          onClick={() => turn(-1)}
          className="hv-outline"
          style={{
            font: "inherit",
            fontSize: 19,
            fontWeight: 700,
            color: "var(--fg)",
            background: "transparent",
            border: "1px solid rgb(var(--fg-rgb) / .45)",
            borderRadius: 999,
            padding: "14px 26px",
            cursor: "pointer",
          }}
        >
          ← Previous side
        </button>
        <div aria-live="polite" style={{ fontSize: 18, color: "var(--fg2)", minWidth: 180, textAlign: "center" }}>
          Side {mod(s.step, N) + 1} of {N} · {cur.role}
        </div>
        <button
          type="button"
          onClick={() => turn(1)}
          className="hv-accent-bg"
          style={{
            font: "inherit",
            fontSize: 19,
            fontWeight: 700,
            color: "var(--on-accent)",
            background: "var(--accent)",
            border: 0,
            borderRadius: 999,
            padding: "15px 27px",
            cursor: "pointer",
          }}
        >
          Next side →
        </button>
      </div>
      <p style={{ margin: "16px 0 0", textAlign: "center", fontSize: 16, color: "var(--fg4)" }}>
        Tip: you can also drag the prism sideways, or use the arrow keys.
      </p>
    </div>
  );

  function endDrag() {
    setS((p) => {
      if (!p.dragging) return p;
      const d = p.drag;
      let ns = Math.round(p.step - d / 120);
      if (ns === p.step && Math.abs(d) > 25) ns += d < 0 ? 1 : -1;
      return { dragging: false, drag: 0, step: ns };
    });
  }
}

/* ------------------------------------------------------------- Brain Form */

function BrainForm({
  topic,
  open,
  setOpen,
}: {
  topic: TopicDetail;
  open: number | null;
  setOpen: (i: number | null) => void;
}) {
  const sides = topic.sides;

  const pos = sides.map((_, i) => {
    const a = ((i * 60 - 90) * Math.PI) / 180;
    return { x: 50 + 39 * Math.cos(a), y: 50 + 40 * Math.sin(a) };
  });
  // Dashed links between every side that shares Key 1, in a ring.
  const k1 = sides.flatMap((v, i) => (v.k1 ? [i] : []));
  const k1Links = k1.length > 1 ? k1.map((a, i) => [a, k1[(i + 1) % k1.length]] as const) : [];

  return (
    <div
      style={{
        border: "1px solid rgb(var(--fg-rgb) / .18)",
        borderRadius: 32,
        padding: 20,
        background: "var(--sunk)",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "12px 28px",
          fontSize: 16,
          color: "var(--fg3)",
          padding: "4px 8px 0",
        }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ width: 28, height: 2, background: "var(--accent)" }}></span>
          {`Shares Key 0 “${topic.key0.word}”`}
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ width: 28, height: 0, borderTop: "2px dashed var(--fg)" }}></span>
          {`Shares Key 1 “${topic.key1.word}”`}
        </span>
        <span>Click a person to open their side.</span>
      </div>
      <div style={{ position: "relative", height: 680, marginTop: 8 }}>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden={true}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" }}
        >
          {pos.map((p, i) => (
            <line
              key={"a" + i}
              x1={50}
              y1={50}
              x2={p.x}
              y2={p.y}
              stroke="var(--accent)"
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
              opacity={open === null || open === i ? 1 : 0.35}
            />
          ))}
          {k1Links.map(([a, b], i) => (
            <line
              key={"b" + i}
              x1={pos[a].x}
              y1={pos[a].y}
              x2={pos[b].x}
              y2={pos[b].y}
              style={{ stroke: "var(--fg)" }}
              strokeWidth={1.5}
              strokeDasharray="6 6"
              vectorEffect="non-scaling-stroke"
              opacity={0.55}
            />
          ))}
        </svg>
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            transform: "translate(-50%,-50%)",
            width: 170,
            height: 170,
            borderRadius: "50%",
            background: "var(--accent)",
            color: "var(--on-accent)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            boxShadow: "0 0 0 14px rgb(255 122 77 / .15),0 0 0 30px rgb(255 122 77 / .07)",
          }}
        >
          <span style={{ fontSize: 14, fontWeight: 700, letterSpacing: ".16em" }}>KEY 0</span>
          <span style={{ fontFamily: SERIF, fontSize: 40, lineHeight: 1.05 }}>{topic.key0.word}</span>
          <span style={{ fontSize: 15 }}>{topic.key0.sidesLabel}</span>
        </div>
        {sides.map((v, i) => {
          const isOpen = open === i;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: `clamp(${isOpen ? 175 : 130}px, ${pos[i].x}%, calc(100% - ${isOpen ? 175 : 130}px))`,
                top: `clamp(${isOpen ? 190 : 60}px, ${pos[i].y}%, calc(100% - ${isOpen ? 190 : 60}px))`,
                transform: "translate(-50%,-50%)",
                zIndex: isOpen ? 10 : 2,
                transition: "left .4s ease, top .4s ease",
              }}
            >
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : i)}
                aria-expanded={isOpen}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "stretch",
                  gap: 12,
                  textAlign: "left",
                  font: "inherit",
                  color: "var(--fg)",
                  background: "var(--surface)",
                  border: `1px solid ${isOpen ? "var(--accent)" : "rgb(var(--fg-rgb) / .3)"}`,
                  borderRadius: 22,
                  padding: "14px 16px",
                  cursor: "pointer",
                  width: isOpen ? "350px" : "250px",
                  boxShadow: "0 18px 50px rgba(0,0,0,.35)",
                  transition: "width .3s ease",
                }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <img
                    src={v.img}
                    alt=""
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: "50%",
                      objectFit: "cover",
                      objectPosition: v.pos,
                      flex: "none",
                    }}
                  />
                  <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                    <span
                      style={{
                        fontSize: 14,
                        fontWeight: 700,
                        letterSpacing: ".14em",
                        textTransform: "uppercase",
                        color: "var(--accent-text)",
                      }}
                    >
                      {v.role}
                    </span>
                    <span style={{ fontSize: 17, lineHeight: 1.3 }}>{v.short}</span>
                  </span>
                </span>
                {isOpen ? (
                  <span
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                      paddingTop: 12,
                      borderTop: "1px solid rgb(var(--fg-rgb) / .18)",
                    }}
                  >
                    <span style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.3 }}>{v.head}</span>
                    <span style={{ fontSize: 18, lineHeight: 1.5, color: "var(--fg2)" }}>
                      <Marked text={v.text} markStyle={sideMark} />
                    </span>
                    <span style={{ fontSize: 15, color: "var(--fg3)" }}>
                      {v.who} · {v.agree} people agree
                    </span>
                  </span>
                ) : (
                  <span
                    style={{
                      alignSelf: "flex-start",
                      fontSize: 14,
                      fontWeight: 700,
                      color: "var(--on-accent)",
                      background: "var(--accent)",
                      borderRadius: 999,
                      padding: "2px 10px",
                    }}
                  >
                    {`KEY 0 · ${topic.key0.word}`}
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
