"use client";

/* eslint-disable @next/next/no-img-element -- plain <img> keeps the design's exact sizing */

import { useEffect, useMemo, useRef, useState } from "react";
import type { AnswerStats } from "@/data/topics/answers";
import type { Answer, TopicData } from "@/data/topics/types";
import { fmt } from "@/components/explore/panels";
import { Marked } from "@/lib/marked";
import { SERIF, markStyle } from "@/lib/styles";
import { useTheme } from "@/lib/theme";

const sideMark = markStyle(5, 5, true);
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** Where each group's card sits, in % of the stage. */
const nodePos = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((i * 360) / n - 90) * (Math.PI / 180);
    return { x: 50 + 39 * Math.cos(a), y: 50 + 40 * Math.sin(a) };
  });

type Cloud = { idx: Int32Array; xs: Float32Array; ys: Float32Array; cx: number; cy: number; R: number; dot: number };

/** One dot per answer, packed in a sunflower pattern between the centre and its group's card. Key 0 answers form the core. */
function buildClouds(answers: Answer[], groups: number, w: number, h: number): Cloud[] {
  const pos = nodePos(groups);
  const members: number[][] = Array.from({ length: groups }, () => []);
  answers.forEach((a, i) => members[a.group].push(i));
  const maxR = 0.105 * Math.min(w, h);
  return members.map((list, g) => {
    list.sort((a, b) => Number(answers[b].key0) - Number(answers[a].key0));
    const n = list.length;
    const px = (pos[g].x / 100) * w;
    const py = (pos[g].y / 100) * h;
    const cx = w / 2 + (px - w / 2) * 0.58;
    const cy = h / 2 + (py - h / 2) * 0.58;
    const R = Math.max(14, Math.min(maxR, 4 * Math.sqrt(n)));
    const dot = Math.max(0.8, Math.min(3.6, (R / Math.sqrt(Math.max(1, n))) * 0.46));
    const xs = new Float32Array(n);
    const ys = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      const rr = R * Math.sqrt((k + 0.5) / n);
      xs[k] = cx + rr * Math.cos(k * GOLDEN);
      ys[k] = cy + rr * Math.sin(k * GOLDEN);
    }
    return { idx: Int32Array.from(list), xs, ys, cx, cy, R, dot };
  });
}

/**
 * Brain Form: key 0 in the centre, the six groups around it, and between
 * them a cloud with one dot per answer, so the crowd behind each side is
 * visible at 100, 1,000 or 10,000 answers. Hover a dot to read it, click to
 * open it.
 */
export function BrainForm({
  topic,
  answers,
  stats,
  openGroup,
  pickAnswer,
}: {
  topic: TopicData;
  answers: Answer[];
  stats: AnswerStats;
  openGroup: (g: number) => void;
  pickAnswer: (i: number) => void;
}) {
  const groups = topic.groups;
  const pos = nodePos(groups.length);
  const theme = useTheme();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 900, h: 680 });
  const [open, setOpen] = useState<number | null>(null);
  const [hover, setHover] = useState<{ i: number; x: number; y: number; r: number } | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const clouds = useMemo(() => buildClouds(answers, groups.length, size.w, size.h), [answers, groups.length, size]);

  // Draw the dots (only when data, size or theme change; hover is a separate DOM ring).
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(size.w * dpr);
    c.height = Math.round(size.h * dpr);
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);
    const css = getComputedStyle(c);
    const fgRgb = css.getPropertyValue("--fg-rgb").trim().split(/\s+/).join(",");
    const key0Color = css.getPropertyValue("--accent").trim() || "#ff7a4d";
    for (const cl of clouds) {
      for (let k = 0; k < cl.idx.length; k++) {
        ctx.fillStyle = answers[cl.idx[k]].key0 ? key0Color : `rgba(${fgRgb},.42)`;
        ctx.beginPath();
        ctx.arc(cl.xs[k], cl.ys[k], cl.dot, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [clouds, answers, size, theme]);

  const findDot = (x: number, y: number) => {
    let best: { i: number; x: number; y: number; r: number } | null = null;
    let bestD = Infinity;
    for (const cl of clouds) {
      const reach = Math.max(6, cl.dot * 2.5);
      if (Math.hypot(x - cl.cx, y - cl.cy) > cl.R + reach) continue;
      for (let k = 0; k < cl.idx.length; k++) {
        const d = Math.hypot(x - cl.xs[k], y - cl.ys[k]);
        if (d < reach && d < bestD) {
          bestD = d;
          best = { i: cl.idx[k], x: cl.xs[k], y: cl.ys[k], r: cl.dot };
        }
      }
    }
    return best;
  };

  const local = (e: React.PointerEvent) => {
    const r = stageRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const k1 = groups.flatMap((g, i) => (g.side.k1 ? [i] : []));
  const k1Links = k1.length > 1 ? k1.map((a, i) => [a, k1[(i + 1) % k1.length]] as const) : [];
  const hovered = hover ? answers[hover.i] : null;
  // Narrow screens: smaller cards so the six don't overlap (an opened card still shows everything).
  const compact = size.w < 560;
  const openW = Math.min(compact ? 300 : 350, size.w - 16);

  return (
    <div
      style={{
        border: "1px solid rgb(var(--fg-rgb) / .18)",
        borderRadius: 28,
        padding: 20,
        background: "var(--sunk)",
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", gap: "10px 24px", fontSize: 15, color: "var(--fg3)", padding: "4px 8px 0" }}>
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: "var(--accent)" }} />
          {`Mentions key 0 “${topic.key0.word}”`}
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: "rgb(var(--fg-rgb) / .42)" }} />
          Doesn&apos;t mention it
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ width: 24, height: 0, borderTop: "2px dashed var(--fg)" }} />
          {`Shares key 1 “${topic.key1.word}”`}
        </span>
        <span>Each dot is one answer. Hover to read, click to open; click a person for their group.</span>
      </div>
      <div
        ref={stageRef}
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse" || (e.target as HTMLElement).closest("button")) {
            if (hover) setHover(null);
            return;
          }
          const p = local(e);
          const d = findDot(p.x, p.y);
          if (d?.i !== hover?.i) setHover(d);
        }}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("button")) return;
          const r = stageRef.current!.getBoundingClientRect();
          const d = findDot(e.clientX - r.left, e.clientY - r.top);
          if (d) pickAnswer(d.i);
        }}
        style={{ position: "relative", height: compact ? 640 : 700, marginTop: 8, cursor: hover ? "pointer" : "default" }}
      >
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
              opacity={open === null || open === i ? 0.9 : 0.3}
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
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
        />
        {hover && (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              left: hover.x - Math.max(5, hover.r + 3),
              top: hover.y - Math.max(5, hover.r + 3),
              width: Math.max(10, hover.r * 2 + 6),
              height: Math.max(10, hover.r * 2 + 6),
              borderRadius: "50%",
              border: "2px solid var(--maze-hover)",
              pointerEvents: "none",
            }}
          />
        )}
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
            pointerEvents: "none",
          }}
        >
          <span style={{ fontSize: 14, fontWeight: 700, letterSpacing: ".16em" }}>KEY 0</span>
          <span style={{ fontFamily: SERIF, fontSize: topic.key0.word.length > 10 ? 26 : 38, lineHeight: 1.05, padding: "0 12px" }}>
            {topic.key0.word}
          </span>
          <span style={{ fontSize: 14 }}>
            {stats.key0Sides} of {groups.length} sides · {stats.agreePct}%
          </span>
        </div>
        {groups.map((g, i) => {
          const isOpen = open === i;
          const mx = isOpen ? openW / 2 + 4 : compact ? 70 : 125;
          const my = isOpen ? (compact ? 170 : 190) : compact ? 36 : 55;
          const v = g.side;
          return (
            <div
              key={g.name}
              style={{
                position: "absolute",
                left: `clamp(${mx}px, ${pos[i].x}%, calc(100% - ${mx}px))`,
                top: `clamp(${my}px, ${pos[i].y}%, calc(100% - ${my}px))`,
                transform: "translate(-50%,-50%)",
                zIndex: isOpen ? 10 : 2,
                transition: "left .4s ease, top .4s ease",
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setOpen(isOpen ? null : i);
                  openGroup(i);
                }}
                aria-expanded={isOpen}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "stretch",
                  gap: compact && !isOpen ? 6 : 10,
                  textAlign: "left",
                  font: "inherit",
                  color: "var(--fg)",
                  background: "var(--surface)",
                  border: `1px solid ${isOpen ? "var(--accent)" : "rgb(var(--fg-rgb) / .3)"}`,
                  borderRadius: 20,
                  padding: compact && !isOpen ? "8px 10px" : "12px 14px",
                  cursor: "pointer",
                  width: isOpen ? openW : compact ? 132 : 240,
                  maxWidth: "calc(100vw - 72px)",
                  boxShadow: "0 18px 50px rgba(0,0,0,.3)",
                  transition: "width .3s ease",
                }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <img
                    src={v.img}
                    alt=""
                    style={{ width: compact ? 32 : 48, height: compact ? 32 : 48, borderRadius: "50%", objectFit: "cover", objectPosition: v.pos, flex: "none" }}
                  />
                  <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                    <span style={{ fontSize: compact ? 10 : 13, fontWeight: 700, letterSpacing: ".12em", textTransform: "uppercase", color: "var(--accent-text)" }}>
                      {v.role}
                    </span>
                    <span style={{ fontSize: compact ? 13 : 16, lineHeight: 1.25 }}>{v.short}</span>
                  </span>
                </span>
                <span style={{ fontSize: 14, color: "var(--fg3)", display: compact && !isOpen ? "none" : undefined }}>
                  {fmt(stats.perGroup[i].count)} people · {Math.round(stats.perGroup[i].pct)}% ·{" "}
                  {Math.round((stats.perGroup[i].key0 / Math.max(1, stats.perGroup[i].count)) * 100)}% say key 0
                </span>
                {isOpen && (
                  <span
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                      paddingTop: 10,
                      borderTop: "1px solid rgb(var(--fg-rgb) / .18)",
                    }}
                  >
                    <span style={{ fontSize: 19, fontWeight: 700, lineHeight: 1.3 }}>{v.head}</span>
                    <span style={{ fontSize: 17, lineHeight: 1.5, color: "var(--fg2)" }}>
                      <Marked text={v.text} markStyle={sideMark} />
                    </span>
                    <span style={{ fontSize: 14, color: "var(--fg3)" }}>
                      {v.who} · {fmt(stats.perGroup[i].sideAgree)} people agree
                    </span>
                  </span>
                )}
              </button>
            </div>
          );
        })}
        {hovered && hover && (
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              left: Math.max(8, Math.min(hover.x + 14, size.w - 288)),
              top: hover.y > size.h - 150 ? hover.y - 130 : hover.y + 14,
              width: Math.min(280, size.w - 16),
              zIndex: 20,
              pointerEvents: "none",
              background: "var(--inv-bg)",
              color: "var(--inv-fg)",
              borderRadius: 14,
              padding: "10px 14px",
              fontSize: 15,
              lineHeight: 1.4,
              boxShadow: "0 12px 30px rgba(0,0,0,.4)",
            }}
          >
            <span style={{ display: "block", fontWeight: 700, fontSize: 12, letterSpacing: ".1em", color: "var(--inv-muted)" }}>
              {hovered.role.toUpperCase()}, {hovered.age} · {groups[hovered.group].name.toUpperCase()}
            </span>
            {hovered.text}
          </div>
        )}
      </div>
    </div>
  );
}
